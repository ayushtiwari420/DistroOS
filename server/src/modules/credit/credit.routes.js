import express from 'express'
import {
  getMyCredit, getAllCredit, getRetailerCredit, debitCredit, repayCredit, updateCreditLimit,
} from './credit.controller.js'
import { protect, authorize } from '../../middleware/auth.middleware.js'
import { validateRepayment } from '../../middleware/validate.middleware.js'

const router = express.Router()

// Retailer route to view own credit account
router.get('/my-credit', protect, authorize('retailer'), getMyCredit)

// Wholesaler-only credit management
router.use(protect, authorize('wholesaler'))

router.get('/',                    getAllCredit)
router.get('/:retailerId',         getRetailerCredit)
router.post('/:retailerId/debit',  debitCredit)
router.post('/:retailerId/repay',  validateRepayment, repayCredit)
router.patch('/:retailerId/limit', updateCreditLimit)

export default router
