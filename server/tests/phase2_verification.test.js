import { describe, it, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.JWT_ACCESS_SECRET = 'test_access_secret_12345678901234567890';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_12345678901234567890';

import { InMemoryTestDb } from './in_memory_db.js';

import * as productService from '../src/modules/products/product.service.js';
import * as retailerService from '../src/modules/retailers/retailer.service.js';
import * as orderService from '../src/modules/orders/order.service.js';
import * as creditService from '../src/modules/credit/credit.service.js';
import * as salesmanService from '../src/modules/salesmen/salesman.service.js';
import * as auditService from '../src/modules/audit/audit.service.js';
import * as authService from '../src/modules/auth/auth.service.js';

import { protect, authorize } from '../src/middleware/auth.middleware.js';
import { createRateLimiter } from '../src/middleware/rateLimit.middleware.js';
import { generateAccessToken, generateRefreshToken, verifyAccessToken } from '../src/utils/token.utils.js';
import { StatusCode } from '../src/utils/apiError.utils.js';

import User from '../src/modules/users/user.model.js';
import Product from '../src/modules/products/product.model.js';
import Order from '../src/modules/orders/order.model.js';
import Credit from '../src/modules/credit/credit.model.js';
import AuditLog from '../src/modules/audit/audit.model.js';

describe('DistroOS Phase 2: Security & Data Integrity Verification Suite', () => {
  const db = new InMemoryTestDb();

  // Test Entities
  const idW_A = new mongoose.Types.ObjectId().toString();
  const idW_B = new mongoose.Types.ObjectId().toString();
  const idAdmin = new mongoose.Types.ObjectId().toString();

  const idR_A = new mongoose.Types.ObjectId().toString();
  const idR_B = new mongoose.Types.ObjectId().toString();

  const idS_A = new mongoose.Types.ObjectId().toString();
  const idS_B = new mongoose.Types.ObjectId().toString();

  const userWholesalerA = { id: idW_A, role: 'wholesaler', name: 'Wholesaler Alpha' };
  const userWholesalerB = { id: idW_B, role: 'wholesaler', name: 'Wholesaler Beta' };
  const userAdmin = { id: idAdmin, role: 'admin', name: 'System Administrator' };

  const userRetailerA = { id: idR_A, role: 'retailer', wholesaler: idW_A, name: 'Retailer A (Alpha Net)' };
  const userRetailerB = { id: idR_B, role: 'retailer', wholesaler: idW_B, name: 'Retailer B (Beta Net)' };

  const userSalesmanA = { id: idS_A, role: 'salesman', wholesaler: idW_A, name: 'Salesman A (Alpha)' };
  const userSalesmanB = { id: idS_B, role: 'salesman', wholesaler: idW_B, name: 'Salesman B (Beta)' };

  before(() => {
    db.install();
  });

  after(() => {
    db.uninstall();
  });

  beforeEach(() => {
    db.reset();

    // Seed standard multi-tenant users
    db.users.push(
      { _id: idW_A, name: 'Wholesaler Alpha', email: 'wa@distro.com', role: 'wholesaler', status: 'active', businessName: 'Alpha Corp' },
      { _id: idW_B, name: 'Wholesaler Beta', email: 'wb@distro.com', role: 'wholesaler', status: 'active', businessName: 'Beta Corp' },
      { _id: idAdmin, name: 'Admin User', email: 'admin@distro.com', role: 'admin', status: 'active' },
      { _id: idR_A, name: 'Retailer Alpha-1', email: 'ra@distro.com', role: 'retailer', wholesaler: idW_A, status: 'active', businessName: 'Store A' },
      { _id: idR_B, name: 'Retailer Beta-1', email: 'rb@distro.com', role: 'retailer', wholesaler: idW_B, status: 'active', businessName: 'Store B' },
      { _id: idS_A, name: 'Salesman Alpha-1', email: 'sa@distro.com', role: 'salesman', wholesaler: idW_A, status: 'active' },
      { _id: idS_B, name: 'Salesman Beta-1', email: 'sb@distro.com', role: 'salesman', wholesaler: idW_B, status: 'active' },
    );
  });

  // ═════════════════════════════════════════════════════════════════════════════
  // SUITE 1: TENANT ISOLATION ACROSS WHOLESALERS (TASKS 1 & 2)
  // ═════════════════════════════════════════════════════════════════════════════
  describe('1. Tenant Isolation & Cross-Tenant Negative Authorization', () => {

    describe('1.1 Product Catalog Isolation', () => {
      it('Wholesaler A cannot view Wholesaler B products in catalog list', async () => {
        await Product.create(
          { name: 'Alpha Sugar 50kg', wholesaler: idW_A, price: 2000, stock: 50, isActive: true },
          { name: 'Beta Rice 25kg', wholesaler: idW_B, price: 1500, stock: 30, isActive: true },
        );

        const resA = await productService.getProducts(userWholesalerA, {});
        assert.strictEqual(resA.products.length, 1);
        assert.strictEqual(resA.products[0].name, 'Alpha Sugar 50kg');

        const resB = await productService.getProducts(userWholesalerB, {});
        assert.strictEqual(resB.products.length, 1);
        assert.strictEqual(resB.products[0].name, 'Beta Rice 25kg');
      });

      it('Wholesaler A cannot retrieve, update, delete, or adjust stock on Wholesaler B product', async () => {
        const prodB = await Product.create({
          name: 'Beta Premium Oil', wholesaler: idW_B, price: 900, stock: 20, isActive: true,
        });

        // 1. Read attempt
        await assert.rejects(
          async () => productService.getProductById(prodB._id, userWholesalerA),
          (err) => err.statusCode === StatusCode.NOT_FOUND
        );

        // 2. Update attempt
        await assert.rejects(
          async () => productService.updateProduct(prodB._id, idW_A, { price: 100 }),
          (err) => err.statusCode === StatusCode.NOT_FOUND
        );

        // 3. Delete attempt
        await assert.rejects(
          async () => productService.deleteProduct(prodB._id, idW_A),
          (err) => err.statusCode === StatusCode.NOT_FOUND
        );

        // 4. Stock adjustment attempt
        await assert.rejects(
          async () => productService.adjustStock(prodB._id, idW_A, 10, 'add'),
          (err) => err.statusCode === StatusCode.NOT_FOUND
        );

        // Verify Product B remained unaltered
        const unchanged = await Product.findById(prodB._id);
        assert.strictEqual(unchanged.price, 900);
        assert.strictEqual(unchanged.stock, 20);
        assert.strictEqual(unchanged.isActive, true);
      });
    });

    describe('1.2 Order Management Isolation', () => {
      it('Wholesaler A cannot read, update status, or record payment on Wholesaler B order', async () => {
        const orderB = await Order.create({
          wholesaler: idW_B,
          retailer: idR_B,
          items: [{ productName: 'Beta Item', quantity: 2, unitPrice: 500, totalPrice: 1000 }],
          totalAmount: 1000,
          amountPaid: 0,
          balanceDue: 1000,
          paymentType: 'credit',
          status: 'pending',
        });

        // 1. Read order attempt
        await assert.rejects(
          async () => orderService.getOrderById(orderB._id, userWholesalerA),
          (err) => err.statusCode === StatusCode.FORBIDDEN
        );

        // 2. Status update attempt
        await assert.rejects(
          async () => orderService.updateOrderStatus(orderB._id, userWholesalerA, 'approved'),
          (err) => err.statusCode === StatusCode.FORBIDDEN
        );

        // 3. Payment record attempt
        await assert.rejects(
          async () => orderService.recordOrderPayment(orderB._id, idW_A, 500),
          (err) => err.statusCode === StatusCode.NOT_FOUND
        );
      });
    });

    describe('1.3 Retailer Network & Salesman Boundaries', () => {
      it('Wholesaler A cannot view, update, delete or link a retailer belonging to Wholesaler B', async () => {
        // Query retailers
        const resA = await retailerService.getRetailers(userWholesalerA, {});
        assert.strictEqual(resA.retailers.length, 1);
        assert.strictEqual(resA.retailers[0]._id.toString(), idR_A);

        // Get details of B's retailer
        await assert.rejects(
          async () => retailerService.getRetailerById(idR_B, idW_A),
          (err) => err.statusCode === StatusCode.NOT_FOUND
        );

        // Update B's retailer
        await assert.rejects(
          async () => retailerService.updateRetailer(idR_B, idW_A, { businessName: 'Hijacked Store' }),
          (err) => err.statusCode === StatusCode.NOT_FOUND
        );

        // Delete B's retailer
        await assert.rejects(
          async () => retailerService.deleteRetailer(idR_B, idW_A),
          (err) => err.statusCode === StatusCode.NOT_FOUND
        );

        // Hijack via linkRetailer
        await assert.rejects(
          async () => retailerService.linkRetailer(idW_A, 'rb@distro.com', 5000),
          (err) => err.statusCode === StatusCode.CONFLICT && err.message.includes('already linked to another wholesaler')
        );
      });

      it('Salesman A only sees retailers in Wholesaler A network and cannot see Retailer B', async () => {
        const resSalesman = await retailerService.getRetailers(userSalesmanA, {});
        assert.strictEqual(resSalesman.retailers.length, 1);
        assert.strictEqual(resSalesman.retailers[0]._id.toString(), idR_A);
      });

      it('Retailer A cannot access orders of Retailer B', async () => {
        const orderB = await Order.create({
          wholesaler: idW_B,
          retailer: idR_B,
          items: [{ productName: 'Beta Item', quantity: 1, unitPrice: 300, totalPrice: 300 }],
          totalAmount: 300,
          paymentType: 'cash',
          status: 'pending',
        });

        await assert.rejects(
          async () => orderService.getOrderById(orderB._id, userRetailerA),
          (err) => err.statusCode === StatusCode.FORBIDDEN
        );
      });
    });

    describe('1.4 Credit Ledger Isolation', () => {
      it('Wholesaler A cannot view, debit, or repay Wholesaler B credit records', async () => {
        await Credit.create(
          { wholesaler: idW_A, retailer: idR_A, creditLimit: 10000, currentDue: 2000, status: 'overdue' },
          { wholesaler: idW_B, retailer: idR_B, creditLimit: 25000, currentDue: 5000, status: 'overdue' },
        );

        // getAllCredit
        const creditA = await creditService.getAllCredit(idW_A);
        assert.strictEqual(creditA.credits.length, 1);
        assert.strictEqual(creditA.credits[0].wholesaler.toString(), idW_A);
        assert.strictEqual(creditA.summary.totalDue, 2000);

        // getRetailerCredit for foreign retailer
        await assert.rejects(
          async () => creditService.getRetailerCredit(idW_A, idR_B),
          (err) => err.statusCode === StatusCode.NOT_FOUND
        );

        // debitCredit on foreign retailer
        await assert.rejects(
          async () => creditService.debitCredit(idW_A, idR_B, 500, 'Malicious Debit'),
          (err) => err.statusCode === StatusCode.NOT_FOUND
        );

        // repayCredit on foreign retailer
        await assert.rejects(
          async () => creditService.repayCredit(idW_A, idR_B, 500, 'Malicious Repay'),
          (err) => err.statusCode === StatusCode.NOT_FOUND
        );
      });

      it('Retailer A querying my-credit only returns their own ledger with their wholesaler', async () => {
        await Credit.create(
          { wholesaler: idW_A, retailer: idR_A, creditLimit: 15000, currentDue: 4000, status: 'overdue' },
          { wholesaler: idW_B, retailer: idR_B, creditLimit: 30000, currentDue: 8000, status: 'overdue' },
        );

        const myCredit = await creditService.getMyCredit(idW_A, idR_A);
        assert.strictEqual(myCredit.creditLimit, 15000);
        assert.strictEqual(myCredit.currentDue, 4000);
        assert.strictEqual(myCredit.availableCredit, 11000);
      });
    });

    describe('1.5 Salesmen & Audit Isolation', () => {
      it('Wholesaler A cannot view, update or deactivate Wholesaler B salesman', async () => {
        const resA = await salesmanService.getSalesmen(userWholesalerA, {});
        assert.strictEqual(resA.salesmen.length, 1);
        assert.strictEqual(resA.salesmen[0]._id.toString(), idS_A);

        await assert.rejects(
          async () => salesmanService.getSalesmanById(idS_B, idW_A),
          (err) => err.statusCode === StatusCode.NOT_FOUND
        );

        await assert.rejects(
          async () => salesmanService.updateSalesman(idS_B, idW_A, { name: 'Renamed' }),
          (err) => err.statusCode === StatusCode.NOT_FOUND
        );

        await assert.rejects(
          async () => salesmanService.deleteSalesman(idS_B, idW_A),
          (err) => err.statusCode === StatusCode.NOT_FOUND
        );
      });

      it('Wholesaler A only receives Wholesaler A audit logs', async () => {
        await AuditLog.create(
          { user: idW_A, wholesaler: idW_A, action: 'PRODUCT_CREATED', resource: 'Product' },
          { user: idW_B, wholesaler: idW_B, action: 'ORDER_APPROVED', resource: 'Order' },
        );

        const logsA = await auditService.getAuditLogs(idW_A, {});
        assert.strictEqual(logsA.logs.length, 1);
        assert.strictEqual(logsA.logs[0].action, 'PRODUCT_CREATED');
      });

      it('Unauthorized roles are rejected from admin endpoints', () => {
        const adminCheck = authorize('admin');
        const next = (err) => err;

        const reqWholesaler = { user: userWholesalerA };
        const reqRetailer = { user: userRetailerA };
        const reqSalesman = { user: userSalesmanA };
        const reqAdmin = { user: userAdmin };

        let errW, errR, errS, errAdm;
        adminCheck(reqWholesaler, {}, (err) => { errW = err; });
        adminCheck(reqRetailer, {}, (err) => { errR = err; });
        adminCheck(reqSalesman, {}, (err) => { errS = err; });
        adminCheck(reqAdmin, {}, (err) => { errAdm = err; });

        assert.strictEqual(errW?.statusCode, StatusCode.FORBIDDEN);
        assert.strictEqual(errR?.statusCode, StatusCode.FORBIDDEN);
        assert.strictEqual(errS?.statusCode, StatusCode.FORBIDDEN);
        assert.strictEqual(errAdm, undefined); // Permitted
      });
    });
  });

  // ═════════════════════════════════════════════════════════════════════════════
  // SUITE 2: AUTHENTICATION & AUTHORIZATION INVARIANTS (TASK 3)
  // ═════════════════════════════════════════════════════════════════════════════
  describe('2. Authentication & Authorization Invariants', () => {

    it('rejects missing or malformed JWT in protect middleware', async () => {
      let errorNoHeader, errorBadPrefix;
      await protect({ headers: {} }, {}, (err) => { errorNoHeader = err; });
      assert.strictEqual(errorNoHeader?.statusCode, StatusCode.UNAUTHORIZED);
      assert.match(errorNoHeader?.message, /No token provided/i);

      await protect({ headers: { authorization: 'Basic 12345' } }, {}, (err) => { errorBadPrefix = err; });
      assert.strictEqual(errorBadPrefix?.statusCode, StatusCode.UNAUTHORIZED);
    });

    it('rejects tampered and forged JWT tokens', async () => {
      const validToken = generateAccessToken({ id: idW_A, role: 'wholesaler' });
      const tamperedToken = validToken.slice(0, -6) + 'abcdef';

      let errorTampered;
      await protect({ headers: { authorization: `Bearer ${tamperedToken}` } }, {}, (err) => { errorTampered = err; });
      assert.strictEqual(errorTampered?.statusCode, StatusCode.UNAUTHORIZED);
      assert.match(errorTampered?.message, /Invalid access token/i);
    });

    it('blocks suspended user accounts even with valid token', async () => {
      const suspendedId = new mongoose.Types.ObjectId().toString();
      db.users.push({
        _id: suspendedId,
        name: 'Suspended Wholesaler',
        email: 'suspended@distro.com',
        role: 'wholesaler',
        status: 'suspended',
      });

      const token = generateAccessToken({ _id: suspendedId, role: 'wholesaler' });
      let suspendedError;
      await protect({ headers: { authorization: `Bearer ${token}` } }, {}, (err) => { suspendedError = err; });
      assert.strictEqual(suspendedError?.statusCode, StatusCode.FORBIDDEN);
      assert.match(suspendedError?.message, /suspended/i);
    });

    it('enforces OTP expiration and 5-attempt brute-force lockout', async () => {
      // 1. Expired OTP
      db.users.push({
        _id: 'user_otp_expired',
        email: 'expired_otp@distro.com',
        resetOtp: '123456',
        resetOtpExpiry: new Date(Date.now() - 60000), // 1 min ago
        resetOtpAttempts: 0,
      });

      await assert.rejects(
        async () => authService.verifyResetOtp('expired_otp@distro.com', '123456'),
        (err) => err.statusCode === StatusCode.BAD_REQUEST && err.message.includes('expired')
      );

      // Verify OTP was cleared on expiry
      const expiredUser = await User.findOne({ email: 'expired_otp@distro.com' });
      assert.strictEqual(expiredUser.resetOtp, undefined);

      // 2. Lockout on 6th attempt
      db.users.push({
        _id: 'user_otp_bruteforce',
        email: 'target@distro.com',
        resetOtp: '888888',
        resetOtpExpiry: new Date(Date.now() + 600000),
        resetOtpAttempts: 0,
      });

      // Attempts 1 to 5 fail with remaining count
      for (let i = 1; i <= 5; i++) {
        await assert.rejects(
          async () => authService.verifyResetOtp('target@distro.com', '000000'),
          (err) => err.statusCode === StatusCode.BAD_REQUEST && err.message.includes(`${5 - i} attempt`)
        );
      }

      // 6th attempt triggers 429 lockout and clears OTP
      await assert.rejects(
        async () => authService.verifyResetOtp('target@distro.com', '000000'),
        (err) => err.statusCode === StatusCode.TOO_MANY_REQUESTS && err.message.includes('Too many invalid OTP attempts')
      );

      const lockedUser = await User.findOne({ email: 'target@distro.com' });
      assert.strictEqual(lockedUser.resetOtp, undefined);
    });

    it('prevents password reset without OTP verification and prevents OTP reuse', async () => {
      db.users.push({
        _id: 'user_otp_reuse',
        email: 'reuse@distro.com',
        resetOtp: '999999',
        resetOtpExpiry: new Date(Date.now() + 600000),
        password: 'OriginalPassword123',
      });

      // Attempt reset without verification
      await assert.rejects(
        async () => authService.executePasswordReset('reuse@distro.com', 'NewSecurePassword123'),
        (err) => err.statusCode === StatusCode.BAD_REQUEST && err.message.includes('verify your OTP first')
      );

      // Verify OTP correctly
      await authService.verifyResetOtp('reuse@distro.com', '999999');
      const verifiedUser = await User.findOne({ email: 'reuse@distro.com' });
      assert.strictEqual(verifiedUser.resetOtp, 'VERIFIED');

      // First password reset succeeds
      const resetResult = await authService.executePasswordReset('reuse@distro.com', 'NewSecurePassword123');
      assert.strictEqual(resetResult.success, true);

      // Second password reset attempt fails (OTP reuse blocked!)
      await assert.rejects(
        async () => authService.executePasswordReset('reuse@distro.com', 'AnotherPassword123'),
        (err) => err.statusCode === StatusCode.BAD_REQUEST
      );
    });

    it('enforces rate limiter thresholds and blocks excessive requests', () => {
      const limiter = createRateLimiter(3, 60000); // 3 requests per min
      const req = { ip: '192.168.1.100' };
      let lastErr = null;
      const next = (err) => { lastErr = err; };

      limiter(req, {}, next);
      assert.strictEqual(lastErr, undefined);

      limiter(req, {}, next);
      assert.strictEqual(lastErr, undefined);

      limiter(req, {}, next);
      assert.strictEqual(lastErr, undefined);

      // 4th request must be rate limited
      limiter(req, {}, next);
      assert.strictEqual(lastErr?.statusCode, StatusCode.TOO_MANY_REQUESTS);
    });
  });

  // ═════════════════════════════════════════════════════════════════════════════
  // SUITE 3: FINANCIAL & INVENTORY INTEGRITY INVARIANTS (TASKS 4 & 5)
  // ═════════════════════════════════════════════════════════════════════════════
  describe('3. Financial & Inventory Integrity Invariants', () => {

    it('correctly calculates cash/upi orders as paid upfront with balanceDue = 0', async () => {
      const product = await Product.create({
        name: 'Grains 10kg', wholesaler: idW_A, price: 500, stock: 100, isActive: true,
      });

      // Cash Order
      const cashOrder = await orderService.createOrder(userRetailerA, {
        items: [{ productId: product._id, quantity: 2 }],
        paymentType: 'cash',
      });
      assert.strictEqual(cashOrder.totalAmount, 1000);
      assert.strictEqual(cashOrder.amountPaid, 1000);
      assert.strictEqual(cashOrder.balanceDue, 0);
      assert.strictEqual(cashOrder.paymentStatus, 'paid');

      // UPI Order
      const upiOrder = await orderService.createOrder(userRetailerA, {
        items: [{ productId: product._id, quantity: 4 }],
        paymentType: 'upi',
      });
      assert.strictEqual(upiOrder.totalAmount, 2000);
      assert.strictEqual(upiOrder.amountPaid, 2000);
      assert.strictEqual(upiOrder.balanceDue, 0);
      assert.strictEqual(upiOrder.paymentStatus, 'paid');
    });

    it('enforces credit limit and blocks orders exceeding available balance', async () => {
      const product = await Product.create({
        name: 'Cooking Oil 15L', wholesaler: idW_A, price: 1500, stock: 50, isActive: true,
      });

      await Credit.create({
        wholesaler: idW_A,
        retailer: idR_A,
        creditLimit: 5000,
        currentDue: 3000, // available credit is 2000
        status: 'overdue',
      });

      // Order of 3 items * 1500 = 4500 (exceeds 2000 available credit)
      await assert.rejects(
        async () => orderService.createOrder(userRetailerA, {
          items: [{ productId: product._id, quantity: 3 }],
          paymentType: 'credit',
        }),
        (err) => err.statusCode === StatusCode.BAD_REQUEST && err.message.includes('Credit limit exceeded')
      );

      // Order of 1 item * 1500 = 1500 (fits within 2000 available credit)
      const validCreditOrder = await orderService.createOrder(userRetailerA, {
        items: [{ productId: product._id, quantity: 1 }],
        paymentType: 'credit',
      });
      assert.strictEqual(validCreditOrder.totalAmount, 1500);
      assert.strictEqual(validCreditOrder.amountPaid, 0);
      assert.strictEqual(validCreditOrder.balanceDue, 1500);
      assert.strictEqual(validCreditOrder.paymentStatus, 'unpaid');

      // Verify credit ledger updated accurately
      const creditRecord = await Credit.findOne({ wholesaler: idW_A, retailer: idR_A });
      assert.strictEqual(creditRecord.currentDue, 4500);
      assert.strictEqual(creditRecord.transactions.length, 1);
      assert.strictEqual(creditRecord.transactions[0].type, 'debit');
      assert.strictEqual(creditRecord.transactions[0].amount, 1500);
    });

    it('handles partial payments on orders and updates balanceDue and paymentStatus in lockstep', async () => {
      const order = await Order.create({
        wholesaler: idW_A,
        retailer: idR_A,
        items: [{ productName: 'Flour 50kg', quantity: 2, unitPrice: 2000, totalPrice: 4000 }],
        totalAmount: 4000,
        amountPaid: 0,
        balanceDue: 4000,
        paymentType: 'credit',
        status: 'pending',
      });

      await Credit.create({
        wholesaler: idW_A,
        retailer: idR_A,
        creditLimit: 10000,
        currentDue: 4000,
        status: 'overdue',
      });

      // 1. Partial payment of 1500
      const afterP1 = await orderService.recordOrderPayment(order._id, idW_A, 1500, 'cash');
      assert.strictEqual(afterP1.amountPaid, 1500);
      assert.strictEqual(afterP1.balanceDue, 2500);
      assert.strictEqual(afterP1.paymentStatus, 'partial');

      // Credit ledger synchronized
      const creditAfterP1 = await Credit.findOne({ wholesaler: idW_A, retailer: idR_A });
      assert.strictEqual(creditAfterP1.currentDue, 2500);

      // 2. Reject overpayment (> 2500 remaining)
      await assert.rejects(
        async () => orderService.recordOrderPayment(order._id, idW_A, 3000, 'upi'),
        (err) => err.statusCode === StatusCode.BAD_REQUEST && err.message.includes('exceeds order balance due')
      );

      // 3. Final payment of remaining 2500
      const afterP2 = await orderService.recordOrderPayment(order._id, idW_A, 2500, 'upi');
      assert.strictEqual(afterP2.amountPaid, 4000);
      assert.strictEqual(afterP2.balanceDue, 0);
      assert.strictEqual(afterP2.paymentStatus, 'paid');

      const creditFinal = await Credit.findOne({ wholesaler: idW_A, retailer: idR_A });
      assert.strictEqual(creditFinal.currentDue, 0);
      assert.strictEqual(creditFinal.status, 'clear');

      // 4. Reject further payments on already paid order
      await assert.rejects(
        async () => orderService.recordOrderPayment(order._id, idW_A, 100),
        (err) => err.statusCode === StatusCode.BAD_REQUEST && err.message.includes('already fully paid')
      );
    });

    it('rolls back previous stock decrements if stock reservation fails midway in multi-item dispatch', async () => {
      const prod1 = await Product.create({ name: 'Stock Item 1', wholesaler: idW_A, price: 100, stock: 10, isActive: true });
      const prod2 = await Product.create({ name: 'Stock Item 2', wholesaler: idW_A, price: 200, stock: 2, isActive: true });

      const order = await Order.create({
        wholesaler: idW_A,
        retailer: idR_A,
        items: [
          { product: prod1._id, productName: 'Stock Item 1', quantity: 5, unitPrice: 100, totalPrice: 500 },
          { product: prod2._id, productName: 'Stock Item 2', quantity: 5, unitPrice: 200, totalPrice: 1000 }, // Only 2 available!
        ],
        totalAmount: 1500,
        paymentType: 'cash',
        status: 'approved',
      });

      // Dispatching must fail because prod2 only has 2 in stock
      await assert.rejects(
        async () => orderService.updateOrderStatus(order._id, userWholesalerA, 'dispatched'),
        (err) => err.statusCode === StatusCode.BAD_REQUEST && err.message.includes('Stock reservation failed')
      );

      // INVENTORY INTEGRITY ASSERTION: Prod1 must remain at 10 (not decremented to 5!)
      const recheckedProd1 = await Product.findById(prod1._id);
      const recheckedProd2 = await Product.findById(prod2._id);
      assert.strictEqual(recheckedProd1.stock, 10, 'Prod1 stock was not rolled back after mid-dispatch failure!');
      assert.strictEqual(recheckedProd2.stock, 2);

      // Order status remains approved
      const recheckedOrder = await Order.findById(order._id);
      assert.strictEqual(recheckedOrder.status, 'approved');
    });

    it('restores inventory and credit debt upon order cancellation', async () => {
      const prod = await Product.create({ name: 'Cancel Test Item', wholesaler: idW_A, price: 500, stock: 20, isActive: true });

      await Credit.create({
        wholesaler: idW_A,
        retailer: idR_A,
        creditLimit: 10000,
        currentDue: 1000,
        status: 'overdue',
      });

      const order = await Order.create({
        wholesaler: idW_A,
        retailer: idR_A,
        items: [{ product: prod._id, productName: 'Cancel Test Item', quantity: 2, unitPrice: 500, totalPrice: 1000 }],
        totalAmount: 1000,
        amountPaid: 0,
        balanceDue: 1000,
        paymentType: 'credit',
        paymentStatus: 'unpaid',
        status: 'dispatched',
      });

      // Decrement stock as if dispatched
      await Product.findByIdAndUpdate(prod._id, { $inc: { stock: -2 } });

      // Cancel the dispatched order
      await orderService.updateOrderStatus(order._id, userWholesalerA, 'cancelled', 'Retailer requested cancellation');

      // 1. Stock restored
      const restoredProd = await Product.findById(prod._id);
      assert.strictEqual(restoredProd.stock, 20);

      // 2. Credit debt restored
      const restoredCredit = await Credit.findOne({ wholesaler: idW_A, retailer: idR_A });
      assert.strictEqual(restoredCredit.currentDue, 0);
      assert.strictEqual(restoredCredit.status, 'clear');

      // 3. Order status cancelled
      const cancelledOrder = await Order.findById(order._id);
      assert.strictEqual(cancelledOrder.status, 'cancelled');
      assert.strictEqual(cancelledOrder.rejectionReason, 'Retailer requested cancellation');
    });
  });
});
