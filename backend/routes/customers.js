const express = require('express');
const router = express.Router();
const {
  getCustomers,
  getCustomer,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  getDebtors,
  recalculateAllDebts
} = require('../controllers/customerController');
const { authorize, authorizeWithPermission } = require('../middleware/authMiddleware');

router.get('/debtors', getDebtors);
router.post('/recalculate-debts', authorize('superadmin', 'admin'), recalculateAllDebts);

router.route('/')
  .get(getCustomers)
  .post(createCustomer);

router.route('/:id')
  .get(getCustomer)
  .put(updateCustomer)
  .delete(authorizeWithPermission('manage_customers'), deleteCustomer);

module.exports = router;
