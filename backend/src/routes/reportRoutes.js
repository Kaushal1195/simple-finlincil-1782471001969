const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
    getDashboardSummary,
    getSpendingByCategory,
    getBudgetAdherence,
    exportTransactionsCSV,
} = require('../controllers/reportController');

router.get('/summary', protect, getDashboardSummary);
router.get('/spending-by-category', protect, getSpendingByCategory);
router.get('/budget-adherence', protect, getBudgetAdherence);
router.get('/export-transactions-csv', protect, exportTransactionsCSV);

module.exports = router;
