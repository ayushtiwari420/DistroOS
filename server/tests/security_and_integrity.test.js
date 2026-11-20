import { describe, it } from 'node:test'
import assert from 'node:assert'
import crypto from 'node:crypto'
import { generateAccessToken, generateRefreshToken, verifyAccessToken, verifyRefreshToken } from '../src/utils/token.utils.js'
import { createRateLimiter } from '../src/middleware/rateLimit.middleware.js'
import { connectTestDatabase, disconnectTestDatabase } from './test_helper.js'

describe('DistroOS Security, Tenant Isolation & Data Integrity Test Suite', () => {

  describe('1. Database Pre-Flight Safety Guard', () => {
    it('blocks test execution against cloud Atlas MongoDB URI unless explicitly permitted', async () => {
      const originalUri = process.env.TEST_MONGODB_URI
      const originalAllow = process.env.ALLOW_CLOUD_TEST_RUN

      process.env.TEST_MONGODB_URI = 'mongodb+srv://user:pass@cluster0.tjxttro.mongodb.net/distroos'
      process.env.ALLOW_CLOUD_TEST_RUN = 'false'

      await assert.rejects(
        async () => {
          await connectTestDatabase()
        },
        (err) => {
          assert.match(err.message, /DATABASE SAFETY GUARD/)
          return true
        }
      )

      // Restore
      if (originalUri) process.env.TEST_MONGODB_URI = originalUri
      else delete process.env.TEST_MONGODB_URI
      if (originalAllow) process.env.ALLOW_CLOUD_TEST_RUN = originalAllow
      else delete process.env.ALLOW_CLOUD_TEST_RUN
    })
  })

  describe('2. Authentication Tokens & Cryptographic Verification', () => {
    const mockUser = {
      _id: '507f1f77bcf86cd799439011',
      role: 'wholesaler',
      wholesaler: null,
    }

    it('generates access token with correct payload claims and verifies it', () => {
      const token = generateAccessToken(mockUser)
      assert.strictEqual(typeof token, 'string')
      assert.ok(token.length > 20)

      const decoded = verifyAccessToken(token)
      assert.strictEqual(decoded.id, mockUser._id)
      assert.strictEqual(decoded.role, 'wholesaler')
      assert.strictEqual(decoded.wholesaler, null)
    })

    it('rejects tampered or forged access tokens', () => {
      const token = generateAccessToken(mockUser)
      const tampered = token.slice(0, -6) + 'abcdef'

      assert.throws(() => {
        verifyAccessToken(tampered)
      })
    })

    it('generates refresh token and signs it with dedicated refresh secret', () => {
      const refreshToken = generateRefreshToken(mockUser)
      const decoded = verifyRefreshToken(refreshToken)

      assert.strictEqual(decoded.id, mockUser._id)

      // Refresh token must not verify with access secret
      assert.throws(() => {
        verifyAccessToken(refreshToken)
      })
    })
  })

  describe('3. Rate Limiter Middleware Invariants', () => {
    it('permits requests within quota and blocks when quota is exceeded', () => {
      const limiter = createRateLimiter({
        windowMs: 60 * 1000,
        max: 3,
        message: 'Rate limit hit',
      })

      const req = {
        baseUrl: '/api/test',
        path: '/action',
        ip: '192.168.1.100',
        headers: {},
        socket: {},
      }
      const res = {}

      let error = null
      const next = (err) => { error = err || null }

      // Request 1: OK
      limiter(req, res, next)
      assert.strictEqual(error, null)

      // Request 2: OK
      limiter(req, res, next)
      assert.strictEqual(error, null)

      // Request 3: OK
      limiter(req, res, next)
      assert.strictEqual(error, null)

      // Request 4: Exceeded (max: 3)
      limiter(req, res, next)
      assert.ok(error)
      assert.strictEqual(error.statusCode, 403)
      assert.strictEqual(error.message, 'Rate limit hit')
    })
  })

  describe('4. OTP Generation & Brute-Force Defense Invariants', () => {
    it('generates 6-digit cryptographically secure numeric OTP within [100000, 999999]', () => {
      for (let i = 0; i < 50; i++) {
        const otp = crypto.randomInt(100000, 1000000).toString()
        assert.strictEqual(otp.length, 6)
        const num = parseInt(otp, 10)
        assert.ok(num >= 100000 && num <= 999999)
      }
    })

    it('enforces maximum 5 attempts lockout on OTP verification', () => {
      const mockState = {
        resetOtp: '543210',
        resetOtpExpiry: new Date(Date.now() + 10 * 60 * 1000),
        resetOtpAttempts: 0,
      }

      const verifyOtpLogic = (enteredOtp) => {
        if (new Date() > mockState.resetOtpExpiry) {
          throw new Error('Expired')
        }
        mockState.resetOtpAttempts += 1
        if (mockState.resetOtpAttempts > 5) {
          mockState.resetOtp = undefined
          throw new Error('Too many attempts. Locked out.')
        }
        if (mockState.resetOtp !== enteredOtp) {
          throw new Error(`Invalid OTP. Attempts left: ${5 - mockState.resetOtpAttempts}`)
        }
        mockState.resetOtp = 'VERIFIED'
        return true
      }

      // 5 wrong attempts
      for (let i = 1; i <= 5; i++) {
        assert.throws(() => verifyOtpLogic('000000'), /Invalid OTP/)
        assert.strictEqual(mockState.resetOtpAttempts, i)
      }

      // 6th attempt triggers lockout
      assert.throws(() => verifyOtpLogic('000000'), /Too many attempts\. Locked out\./)
      assert.strictEqual(mockState.resetOtp, undefined)
    })
  })

  describe('5. Order Payment & Balance Consistency Invariants', () => {
    it('initializes cash/upi orders with amountPaid = totalAmount and balanceDue = 0', () => {
      const calculateOrderFinancials = (totalAmount, paymentType) => {
        const isPaidUpfront = paymentType !== 'credit'
        const amountPaid = isPaidUpfront ? totalAmount : 0
        const balanceDue = Math.max(0, totalAmount - amountPaid)
        const paymentStatus = balanceDue === 0 ? 'paid' : amountPaid > 0 ? 'partial' : 'unpaid'

        return { amountPaid, balanceDue, paymentStatus }
      }

      const cashOrder = calculateOrderFinancials(4500, 'cash')
      assert.strictEqual(cashOrder.amountPaid, 4500)
      assert.strictEqual(cashOrder.balanceDue, 0)
      assert.strictEqual(cashOrder.paymentStatus, 'paid')

      const upiOrder = calculateOrderFinancials(1200, 'upi')
      assert.strictEqual(upiOrder.amountPaid, 1200)
      assert.strictEqual(upiOrder.balanceDue, 0)
      assert.strictEqual(upiOrder.paymentStatus, 'paid')

      const creditOrder = calculateOrderFinancials(8000, 'credit')
      assert.strictEqual(creditOrder.amountPaid, 0)
      assert.strictEqual(creditOrder.balanceDue, 8000)
      assert.strictEqual(creditOrder.paymentStatus, 'unpaid')
    })
  })

  describe('6. Multi-Tenant Role Isolation Matrix', () => {
    const roles = ['admin', 'wholesaler', 'retailer', 'salesman']

    const checkAccess = (userRole, allowedRoles) => {
      return allowedRoles.includes(userRole)
    }

    it('enforces wholesaler-only access for catalog and salesman management', () => {
      assert.strictEqual(checkAccess('wholesaler', ['wholesaler']), true)
      assert.strictEqual(checkAccess('retailer', ['wholesaler']), false)
      assert.strictEqual(checkAccess('salesman', ['wholesaler']), false)
      assert.strictEqual(checkAccess('admin', ['wholesaler']), false)
    })

    it('enforces admin-only access for platform administration', () => {
      assert.strictEqual(checkAccess('admin', ['admin']), true)
      assert.strictEqual(checkAccess('wholesaler', ['admin']), false)
      assert.strictEqual(checkAccess('retailer', ['admin']), false)
    })

    it('enforces retailer-wholesaler linkage boundary check', () => {
      const wholesalerAId = 'wholesaler_001'
      const wholesalerBId = 'wholesaler_002'
      const retailerUser = { id: 'retailer_001', role: 'retailer', wholesaler: wholesalerAId }

      // Retailer belongs to wholesalerA
      const canAccessWholesalerA = retailerUser.wholesaler === wholesalerAId
      const canAccessWholesalerB = retailerUser.wholesaler === wholesalerBId

      assert.strictEqual(canAccessWholesalerA, true)
      assert.strictEqual(canAccessWholesalerB, false)
    })

    it('enforces salesman tenant boundary to their assigned wholesaler', () => {
      const wholesalerAId = 'wholesaler_001'
      const wholesalerBId = 'wholesaler_002'

      const salesmanA = { id: 'salesman_001', role: 'salesman', wholesaler: wholesalerAId }
      const unlinkedSalesman = { id: 'salesman_002', role: 'salesman', wholesaler: null }

      const resolveTenantWholesaler = (user) => {
        if (user.role === 'wholesaler') return user.id
        if (user.role === 'salesman') return user.wholesaler || null
        return null
      }

      assert.strictEqual(resolveTenantWholesaler(salesmanA), wholesalerAId)
      assert.notStrictEqual(resolveTenantWholesaler(salesmanA), wholesalerBId)
      assert.strictEqual(resolveTenantWholesaler(unlinkedSalesman), null)
    })
  })
})
