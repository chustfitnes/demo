const express = require('express');
const router = express.Router();
const {
  getPayments,
  createPayment,
  getCustomerPayments,
  deletePayment,
  updatePayment
} = require('../controllers/paymentController');

const idempotency = require('../middleware/idempotency');
const { authorizeWithPermission } = require('../middleware/authMiddleware');

router.route('/')
  .get(getPayments)
  .post(idempotency, createPayment);

router.get('/customer/:customerId', getCustomerPayments);

// To'lovni tahrirlash/o'chirish mijoz qarzini o'zgartiradi — faqat admin yoki manage_finances huquqi
router.route('/:id')
  .put(authorizeWithPermission('manage_finances'), updatePayment)
  .delete(authorizeWithPermission('manage_finances'), deletePayment);

module.exports = router;
