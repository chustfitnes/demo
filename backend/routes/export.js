const express = require('express');
const router = express.Router();
const exportController = require('../controllers/exportController');
const { authorize } = require('../middleware/authMiddleware');

// Export AI Analytics report to Excel
router.post('/excel', exportController.exportAiAnalyticsExcel);

// To'liq baza eksporti — faqat superadmin/admin (mijozlar, tan narxlar, to'lovlar)
// Export Full Database to Multi-sheet Excel
router.get('/full-backup', authorize('superadmin', 'admin'), exportController.exportFullDatabaseExcel);

// Export Full Database to JSON
router.get('/full-backup-json', authorize('superadmin', 'admin'), exportController.exportFullDatabaseJson);

module.exports = router;
