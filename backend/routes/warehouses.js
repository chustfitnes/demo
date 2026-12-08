const express = require('express');
const router = express.Router();
const {
  getAllWarehouses,
  createWarehouse,
  updateWarehouse,
  deleteWarehouse
} = require('../controllers/warehouseController');
const { authorize } = require('../middleware/authMiddleware');

// Ombor yaratish/tahrirlash/o'chirish — frontend'dagi /warehouses sahifa ruxsati bilan bir xil
const canManageWarehouses = authorize('superadmin', 'admin', 'manager');

router.route('/')
  .get(getAllWarehouses)
  .post(canManageWarehouses, createWarehouse);

router.route('/:id')
  .put(canManageWarehouses, updateWarehouse)
  .delete(canManageWarehouses, deleteWarehouse);

module.exports = router;
