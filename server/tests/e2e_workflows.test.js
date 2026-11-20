import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { chromium } from '../../client/node_modules/playwright/index.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Import in-memory database mock
import { InMemoryTestDb } from './in_memory_db.js';
import User from '../src/modules/users/user.model.js';
import Product from '../src/modules/products/product.model.js';
import Order from '../src/modules/orders/order.model.js';
import Credit from '../src/modules/credit/credit.model.js';
import AuditLog from '../src/modules/audit/audit.model.js';

describe('DistroOS Phase 3: End-to-End Browser Workflows & Dashboard Audit', () => {
  let db;
  let browser;
  let distDir;
  let indexHtml;

  // Synthetic Test IDs
  const wholesalerId = new mongoose.Types.ObjectId();
  const retailerId = new mongoose.Types.ObjectId();
  const salesmanId = new mongoose.Types.ObjectId();
  const adminId = new mongoose.Types.ObjectId();
  const pendingWholesalerId = new mongoose.Types.ObjectId();
  const productId1 = new mongoose.Types.ObjectId();
  const productId2 = new mongoose.Types.ObjectId();
  const orderId = new mongoose.Types.ObjectId();

  before(async () => {
    // 1. Initialize In-Memory Database
    db = new InMemoryTestDb();
    db.install();

    // 2. Set Test Tokens
    process.env.JWT_ACCESS_SECRET = 'e2e-test-access-secret-32-chars-long!';
    process.env.JWT_REFRESH_SECRET = 'e2e-test-refresh-secret-32-chars-long!';

    // 3. Seed Synthetic Data for All Roles
    await User.create([
      {
        _id: adminId,
        name: 'Super Admin',
        email: 'admin@distro.os',
        role: 'admin',
        status: 'active',
      },
      {
        _id: wholesalerId,
        name: 'National Distro Co',
        businessName: 'National Distro Co',
        email: 'wholesaler@distro.os',
        role: 'wholesaler',
        city: 'Mumbai',
        status: 'active',
      },
      {
        _id: pendingWholesalerId,
        name: 'Gujarat Provisions',
        businessName: 'Gujarat Provisions',
        email: 'pending@distro.os',
        role: 'wholesaler',
        city: 'Ahmedabad',
        status: 'pending',
      },
      {
        _id: retailerId,
        name: 'Sharma Kirana',
        businessName: 'Sharma Kirana Store',
        email: 'retailer@distro.os',
        role: 'retailer',
        wholesaler: wholesalerId,
        city: 'Mumbai',
        status: 'active',
      },
      {
        _id: salesmanId,
        name: 'Ramesh Field Agent',
        businessName: 'South Route',
        email: 'salesman@distro.os',
        role: 'salesman',
        wholesaler: wholesalerId,
        city: 'Mumbai',
        status: 'active',
      },
    ]);

    await Product.create([
      {
        _id: productId1,
        wholesaler: wholesalerId,
        name: 'Premium Basmati Rice 5kg',
        category: 'Grains & Cereals',
        price: 450,
        stock: 120,
        minOrderQuantity: 5,
        isActive: true,
      },
      {
        _id: productId2,
        wholesaler: wholesalerId,
        name: 'Refined Mustard Oil 1L',
        category: 'Cooking Oils',
        price: 160,
        stock: 200,
        minOrderQuantity: 10,
        isActive: true,
      },
    ]);

    await Credit.create({
      wholesaler: wholesalerId,
      retailer: retailerId,
      creditLimit: 50000,
      currentDue: 12500,
      status: 'active',
      transactions: [
        {
          type: 'debit',
          amount: 12500,
          runningBalance: 12500,
          note: 'Opening Credit Balance',
          date: new Date(),
        },
      ],
    });

    await Order.create({
      _id: orderId,
      orderNumber: 'ORD-2026-0001',
      wholesaler: wholesalerId,
      retailer: retailerId,
      salesman: salesmanId,
      items: [
        {
          product: productId1,
          productName: 'Premium Basmati Rice 5kg',
          quantity: 10,
          unitPrice: 450,
          totalPrice: 4500,
        },
        {
          product: productId2,
          productName: 'Refined Mustard Oil 1L',
          quantity: 50,
          unitPrice: 160,
          totalPrice: 8000,
        },
      ],
      totalAmount: 12500,
      amountPaid: 0,
      balanceDue: 12500,
      paymentType: 'credit',
      paymentStatus: 'unpaid',
      status: 'approved',
      notes: 'Weekly store replenishment',
    });

    // 4. Read Frontend Distribution Files
    distDir = path.resolve('client/dist');
    assert.ok(fs.existsSync(distDir), 'client/dist directory must exist (run npm run build)');
    indexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');

    // 5. Ensure docs/screenshots directory exists
    const screenshotsDir = path.resolve('docs/screenshots');
    if (!fs.existsSync(screenshotsDir)) {
      fs.mkdirSync(screenshotsDir, { recursive: true });
    }

    // 6. Launch Headless Chrome
    browser = await chromium.launch({
      executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      headless: true,
      args: ['--disable-web-security', '--no-sandbox'],
    });
  });

  after(async () => {
    if (browser) await browser.close();
    if (db) db.uninstall();
  });

  // Helper to setup mock routing for a page session
  async function createRoutedPage(currentUser, viewport = { width: 1280, height: 800 }) {
    const page = await browser.newPage({
      viewport,
    });

    await page.route('**/*', async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const pathname = url.pathname;
      const method = req.method();

      // Serve static assets from client/dist
      if (pathname.startsWith('/assets/')) {
        const filePath = path.join(distDir, pathname);
        if (fs.existsSync(filePath)) {
          const ext = path.extname(filePath);
          const contentType = ext === '.css' ? 'text/css' : ext === '.js' ? 'application/javascript' : 'application/octet-stream';
          await route.fulfill({
            status: 200,
            contentType,
            body: fs.readFileSync(filePath),
          });
          return;
        }
      }

      // Handle Backend API Calls
      if (pathname.startsWith('/api/')) {
        const apiPath = pathname.replace('/api', '');

        // ── /auth/me / refresh / login ──
        if (apiPath === '/auth/refresh') {
          if (currentUser) {
            await route.fulfill({
              status: 200,
              contentType: 'application/json',
              body: JSON.stringify({ accessToken: 'mock-token', user: currentUser }),
            });
          } else {
            await route.fulfill({ status: 401, body: JSON.stringify({ message: 'No session' }) });
          }
          return;
        }

        if (apiPath === '/auth/me') {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ success: true, user: currentUser }),
          });
          return;
        }

        if (apiPath === '/auth/login' && method === 'POST') {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ success: true, accessToken: 'mock-token', user: currentUser }),
          });
          return;
        }

        // ── Admin Endpoints ──
        if (apiPath === '/admin/stats') {
          const wholesalers = db.users.filter(u => u.role === 'wholesaler');
          const retailers = db.users.filter(u => u.role === 'retailer');
          const salesmen = db.users.filter(u => u.role === 'salesman');
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              success: true,
              stats: {
                totalWholesalers: wholesalers.length,
                activeWholesalers: wholesalers.filter(w => w.status === 'active').length,
                pendingWholesalers: wholesalers.filter(w => w.status === 'pending').length,
                totalRetailers: retailers.length,
                totalSalesmen: salesmen.length,
                totalOrders: db.orders.length,
                pendingOrders: db.orders.filter(o => o.status === 'pending').length,
                totalRevenue: db.orders.reduce((s, o) => s + (o.totalAmount || 0), 0),
                monthlyOrders: [
                  { _id: { month: 2, year: 2026 }, count: 12, revenue: 145000 },
                  { _id: { month: 3, year: 2026 }, count: 28, revenue: 380000 },
                ],
              },
            }),
          });
          return;
        }

        if (apiPath.startsWith('/admin/wholesalers')) {
          if (method === 'PATCH' && apiPath.includes('/status')) {
            const id = apiPath.split('/')[3];
            const body = JSON.parse(req.postData() || '{}');
            const target = db.users.find(u => (u._id?.toString() === id || u.id === id));
            if (target) target.status = body.status;
            await route.fulfill({
              status: 200,
              contentType: 'application/json',
              body: JSON.stringify({ success: true, message: `Status updated to ${body.status}` }),
            });
            return;
          }

          const wholesalers = db.users.filter(u => u.role === 'wholesaler').map(w => ({
            ...w,
            counts: {
              retailers: db.users.filter(r => r.role === 'retailer' && r.wholesaler?.toString() === w._id.toString()).length,
              salesmen: db.users.filter(s => s.role === 'salesman' && s.wholesaler?.toString() === w._id.toString()).length,
              orders: db.orders.filter(o => o.wholesaler?.toString() === w._id.toString()).length,
            },
          }));
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ success: true, wholesalers }),
          });
          return;
        }

        if (apiPath === '/audit') {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              success: true,
              logs: [
                { _id: 'aud1', action: 'ORDER_DISPATCHED', details: { orderId: 'ORD-2026-0001' }, createdAt: new Date() },
                { _id: 'aud2', action: 'STATUS_APPROVED', details: { wholesaler: 'National Distro' }, createdAt: new Date() },
              ],
            }),
          });
          return;
        }

        // ── Orders Endpoints ──
        if (apiPath === '/orders/stats') {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              total: db.orders.length,
              pending: db.orders.filter(o => o.status === 'pending').length,
              approved: db.orders.filter(o => o.status === 'approved').length,
              dispatched: db.orders.filter(o => o.status === 'dispatched').length,
              delivered: db.orders.filter(o => o.status === 'delivered').length,
              cancelled: db.orders.filter(o => o.status === 'cancelled').length,
              revenue: 12500,
            }),
          });
          return;
        }

        if (apiPath.startsWith('/orders')) {
          if (method === 'PATCH' && apiPath.includes('/status')) {
            const parts = apiPath.split('/');
            const id = parts[2];
            const body = JSON.parse(req.postData() || '{}');
            const target = db.orders.find(o => o._id.toString() === id);
            if (target) {
              target.status = body.status;
              if (body.status === 'dispatched') target.dispatchedAt = new Date();
              if (body.status === 'delivered') target.deliveredAt = new Date();
            }
            await route.fulfill({
              status: 200,
              contentType: 'application/json',
              body: JSON.stringify({ success: true, order: target }),
            });
            return;
          }

          if (method === 'PATCH' && apiPath.includes('/payment')) {
            const parts = apiPath.split('/');
            const id = parts[2];
            const body = JSON.parse(req.postData() || '{}');
            const target = db.orders.find(o => o._id.toString() === id);
            if (target) {
              target.amountPaid = (target.amountPaid || 0) + Number(body.amount);
              target.balanceDue = Math.max(0, target.totalAmount - target.amountPaid);
              target.paymentStatus = target.balanceDue === 0 ? 'paid' : 'partial';
            }
            await route.fulfill({
              status: 200,
              contentType: 'application/json',
              body: JSON.stringify({ success: true, order: target, message: 'Payment recorded.' }),
            });
            return;
          }

          if (method === 'POST') {
            const body = JSON.parse(req.postData() || '{}');
            const newOrder = {
              _id: new mongoose.Types.ObjectId(),
              orderNumber: `ORD-${Date.now().toString().slice(-4)}`,
              wholesaler: currentUser?.role === 'wholesaler' ? currentUser._id : wholesalerId,
              retailer: currentUser?.role === 'retailer' ? currentUser._id : (body.retailerId || retailerId),
              items: (body.items || []).map(i => ({
                product: i.productId,
                quantity: i.quantity,
                unitPrice: 450,
                totalPrice: 450 * i.quantity,
              })),
              totalAmount: (body.items || []).reduce((s, i) => s + 450 * i.quantity, 0),
              paymentType: body.paymentType || 'cash',
              paymentStatus: body.paymentType === 'credit' ? 'unpaid' : 'paid',
              status: 'pending',
              createdAt: new Date(),
            };
            db.orders.push(newOrder);
            await route.fulfill({
              status: 201,
              contentType: 'application/json',
              body: JSON.stringify({ success: true, order: newOrder }),
            });
            return;
          }

          // Single order fetch
          const parts = apiPath.split('/');
          if (parts.length === 3 && parts[2]) {
            const singleOrder = db.orders.find(o => o._id.toString() === parts[2]);
            await route.fulfill({
              status: 200,
              contentType: 'application/json',
              body: JSON.stringify({
                success: true,
                order: singleOrder ? {
                  ...singleOrder,
                  retailer: db.users.find(u => u._id.toString() === singleOrder.retailer?.toString()) || { name: 'Sharma Kirana' },
                  salesman: db.users.find(u => u._id.toString() === singleOrder.salesman?.toString()) || { name: 'Ramesh Field Agent', phone: '9876543210' },
                } : null,
              }),
            });
            return;
          }

          // Order list
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              success: true,
              orders: db.orders.map(o => ({
                ...o,
                retailer: db.users.find(u => u._id.toString() === o.retailer?.toString()) || { name: 'Sharma Kirana', businessName: 'Sharma Kirana Store' },
              })),
              pagination: { total: db.orders.length, page: 1, limit: 20 },
            }),
          });
          return;
        }

        // ── Products Endpoints ──
        if (apiPath.startsWith('/products')) {
          if (method === 'POST') {
            const newProd = {
              _id: new mongoose.Types.ObjectId(),
              name: 'Wheat Atta 10kg Bag',
              category: 'Flour & Grains',
              price: 380,
              stock: 80,
              isActive: true,
              wholesaler: wholesalerId,
            };
            db.products.push(newProd);
            await route.fulfill({
              status: 201,
              contentType: 'application/json',
              body: JSON.stringify({ success: true, product: newProd }),
            });
            return;
          }

          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              success: true,
              products: db.products,
              pagination: { total: db.products.length, page: 1, limit: 20 },
            }),
          });
          return;
        }

        // ── Retailers Endpoints ──
        if (apiPath.startsWith('/retailers')) {
          const retailers = db.users.filter(u => u.role === 'retailer').map(r => ({
            ...r,
            credit: db.credits.find(c => c.retailer?.toString() === r._id.toString()) || { creditLimit: 50000, currentDue: 12500 },
          }));
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ success: true, retailers }),
          });
          return;
        }

        // ── Salesmen Endpoints ──
        if (apiPath.startsWith('/salesmen')) {
          const salesmen = db.users.filter(u => u.role === 'salesman');
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ success: true, salesmen }),
          });
          return;
        }

        // ── Credit Endpoints ──
        if (apiPath === '/credit/my-credit') {
          const credit = db.credits.find(c => c.retailer?.toString() === currentUser?._id?.toString()) || {
            creditLimit: 50000,
            currentDue: 12500,
            availableCredit: 37500,
            status: 'active',
          };
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ success: true, credit }),
          });
          return;
        }

        if (apiPath.startsWith('/credit')) {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ success: true, credits: db.credits }),
          });
          return;
        }

        // ── Analytics / Command Center ──
        if (apiPath === '/analytics/command-center') {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              success: true,
              todayRevenue: 12500,
              totalOrders: db.orders.length,
              pendingOrders: db.orders.filter(o => o.status === 'pending').length,
              activeRetailers: 1,
              lowStockCount: 0,
            }),
          });
          return;
        }

        // Default empty response for other analytics
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true }),
        });
        return;
      }

      // Serve index.html for all frontend SPA navigation
      await route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: indexHtml,
      });
    });

    return page;
  }

  // ─────────────────────────────────────────────────────────────
  // 1. ADMIN DASHBOARD & APPROVAL WORKFLOW
  // ─────────────────────────────────────────────────────────────
  test('1. Admin Dashboard: loads live stats, displays wholesalers, and approves pending account', async () => {
    const adminUser = {
      _id: adminId,
      name: 'Super Admin',
      email: 'admin@distro.os',
      role: 'admin',
    };

    const page = await createRoutedPage(adminUser);
    await page.goto('http://localhost:5000/dashboard/admin', { waitUntil: 'networkidle' });

    // Verify Admin Header
    const heading = await page.textContent('h1');
    assert.match(heading, /Platform Overview/i);

    // Verify live metrics rendered from API (2 wholesalers in DB)
    const pageText = await page.textContent('main');
    assert.ok(pageText.includes('Total Wholesalers'), 'Should show Total Wholesalers card');
    assert.ok(pageText.includes('Pending Wholesaler Approvals'), 'Should show Pending Wholesaler Approvals card');
    assert.ok(pageText.includes('Gujarat Provisions'), 'Pending wholesaler Gujarat Provisions should be listed');

    // Screenshot of Admin Dashboard
    await page.screenshot({ path: 'docs/screenshots/01-admin-overview.png' });

    // Click "Approve" button for pending wholesaler
    const approveBtn = page.getByRole('button', { name: /✓ Approve/i }).first();
    await approveBtn.click();
    await page.waitForTimeout(300);

    // Verify the pending status changed in database
    const updatedWholesaler = db.users.find(u => u._id.toString() === pendingWholesalerId.toString());
    assert.equal(updatedWholesaler.status, 'active', 'Pending wholesaler should now be active');

    await page.close();
  });

  // ─────────────────────────────────────────────────────────────
  // 2. WHOLESALER DASHBOARD & ORDERS WORKFLOW
  // ─────────────────────────────────────────────────────────────
  test('2. Wholesaler Dashboard: displays catalog, navigates orders, and records partial order payment', async () => {
    const wholesalerUser = {
      _id: wholesalerId,
      name: 'National Distro Co',
      email: 'wholesaler@distro.os',
      role: 'wholesaler',
    };

    const page = await createRoutedPage(wholesalerUser);
    await page.goto('http://localhost:5000/dashboard/wholesaler', { waitUntil: 'networkidle' });

    // Verify Overview loaded
    await page.waitForSelector('text=National Distro Co');
    await page.screenshot({ path: 'docs/screenshots/02-wholesaler-dashboard.png' });

    // Navigate to Orders Tab
    const ordersNav = page.locator('button', { hasText: 'Orders' }).first();
    await ordersNav.click();
    await page.waitForTimeout(500);

    // Verify order rendered in table
    const tableText = await page.textContent('main');
    assert.ok(tableText.includes('ORD-2026-0001'), 'Should display order ORD-2026-0001');

    // Click on order row or detail action to open Order Detail View
    const orderLink = page.locator('text=ORD-2026-0001').first();
    await orderLink.click();
    await page.waitForTimeout(500);

    // Verify OrderDetailView rendered with payment status
    const detailContent = await page.textContent('main');
    assert.ok(detailContent.includes('Payment & Credit'), 'Should show Payment & Credit section');
    assert.ok(detailContent.includes('Amount Paid'), 'Should show Amount Paid');
    assert.ok(detailContent.includes('Balance Due'), 'Should show Balance Due');

    // Screenshot of Order Detail View
    await page.screenshot({ path: 'docs/screenshots/03-wholesaler-orders.png' });

    // Click "Record Payment" button
    const recordPaymentBtn = page.locator('button', { hasText: 'Record Payment' }).first();
    if (await recordPaymentBtn.isVisible()) {
      await recordPaymentBtn.click();
      await page.waitForSelector('text=Payment Amount');

      // Enter payment amount (e.g. 5000)
      const amtInput = page.locator('input[placeholder="Enter amount"]');
      await amtInput.fill('5000');

      const submitPaymentBtn = page.locator('button:has-text("Record Payment")').last();
      await submitPaymentBtn.click();
      await page.waitForTimeout(500);

      // Verify payment was recorded in order
      const targetOrder = db.orders.find(o => o.orderNumber === 'ORD-2026-0001');
      assert.equal(targetOrder.amountPaid, 5000, 'Order amountPaid should be updated to 5000');
      assert.equal(targetOrder.balanceDue, 7500, 'Order balanceDue should be decremented to 7500');
      assert.equal(targetOrder.paymentStatus, 'partial', 'Order paymentStatus should be partial');
    }

    await page.close();
  });

  // ─────────────────────────────────────────────────────────────
  // 3. RETAILER DASHBOARD & ORDER PLACEMENT
  // ─────────────────────────────────────────────────────────────
  test('3. Retailer Dashboard: verifies credit overview and completes product order checkout', async () => {
    const retailerUser = {
      _id: retailerId,
      name: 'Sharma Kirana',
      email: 'retailer@distro.os',
      role: 'retailer',
      wholesaler: wholesalerId,
    };

    const page = await createRoutedPage(retailerUser);
    await page.goto('http://localhost:5000/dashboard/retailer', { waitUntil: 'networkidle' });

    // Verify Retailer Dashboard Overview
    await page.waitForSelector('text=Sharma Kirana');
    const mainText = await page.textContent('main');
    assert.ok(mainText.includes('Credit Status'), 'Should display Credit Status section');

    // Navigate to Place Order
    const placeOrderNav = page.locator('button', { hasText: 'Place Order' }).first();
    await placeOrderNav.click();
    await page.waitForTimeout(500);

    // Verify catalog displayed
    const catalogText = await page.textContent('main');
    assert.ok(catalogText.includes('Premium Basmati Rice'), 'Should show Basmati rice product');

    // Capture screenshot of Place Order screen
    await page.screenshot({ path: 'docs/screenshots/04-retailer-dashboard.png' });

    // Add product to cart
    const addBtn = page.locator('button:has-text("+ Add")').first();
    await addBtn.click();
    await page.waitForTimeout(200);

    // Verify cart count updated and submit order
    const orderBtn = page.locator('button:has-text("Confirm Order")').or(page.locator('button:has-text("Place Order")')).last();
    if (await orderBtn.isVisible()) {
      await orderBtn.click();
      await page.waitForTimeout(500);

      // Verify order creation confirmation
      const confirmationText = await page.textContent('main');
      assert.ok(confirmationText.includes('Order Placed!') || confirmationText.includes('Sent to wholesaler'), 'Should show order confirmation message');
    }

    await page.close();
  });

  // ─────────────────────────────────────────────────────────────
  // 4. SALESMAN DASHBOARD & OPERATIONS
  // ─────────────────────────────────────────────────────────────
  test('4. Salesman Dashboard: views assigned retailers and route performance', async () => {
    const salesmanUser = {
      _id: salesmanId,
      name: 'Ramesh Field Agent',
      email: 'salesman@distro.os',
      role: 'salesman',
      wholesaler: wholesalerId,
    };

    const page = await createRoutedPage(salesmanUser);
    await page.goto('http://localhost:5000/dashboard/salesman', { waitUntil: 'networkidle' });

    // Verify Salesman Dashboard loaded
    await page.waitForSelector('text=Ramesh Field Agent');
    const pageContent = await page.textContent('main');
    assert.ok(pageContent.includes('Retailers'), 'Should show retailer metrics');

    // Screenshot of Salesman Dashboard
    await page.screenshot({ path: 'docs/screenshots/05-salesman-dashboard.png' });

    // Navigate to Retailers
    const retailersTab = page.locator('button', { hasText: 'My Retailers' }).first();
    await retailersTab.click();
    await page.waitForTimeout(500);

    const retailersList = await page.textContent('main');
    assert.ok(retailersList.includes('Sharma Kirana'), 'Assigned retailer should appear in salesman network');

    await page.close();
  });

  // ─────────────────────────────────────────────────────────────
  // 5. RESPONSIVE LAYOUT AUDIT
  // ─────────────────────────────────────────────────────────────
  test('5. Responsive Layout Audit: mobile and tablet viewports maintain UI integrity', async () => {
    const wholesalerUser = {
      _id: wholesalerId,
      name: 'National Distro Co',
      email: 'wholesaler@distro.os',
      role: 'wholesaler',
    };

    const page = await createRoutedPage(wholesalerUser);

    // Test Mobile Viewport (iPhone SE / 375x667)
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('http://localhost:5000/dashboard/wholesaler', { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);

    // Ensure page rendered without horizontal overflow
    const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
    assert.ok(bodyWidth <= 385, `Mobile body width (${bodyWidth}) should not exceed screen boundary`);

    // Screenshot of Mobile View
    await page.screenshot({ path: 'docs/screenshots/06-mobile-view.png' });

    // Test Tablet Viewport (iPad / 768x1024)
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.waitForTimeout(300);

    const tabletBodyWidth = await page.evaluate(() => document.body.scrollWidth);
    assert.ok(tabletBodyWidth <= 780, `Tablet body width (${tabletBodyWidth}) should not exceed screen boundary`);

    await page.close();
  });
});
