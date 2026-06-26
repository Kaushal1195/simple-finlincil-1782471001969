const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
    getTransactions,
    getTransactionById,
    createTransaction,
    updateTransaction,
    deleteTransaction,
    importTransactionsCSV,
} = require('../controllers/transactionController');

router.route('/')
    .get(protect, getTransactions)
    .post(protect, createTransaction);

router.post('/import-csv', protect, importTransactionsCSV);

router.route('/:id')
    .get(protect, getTransactionById)
    .put(protect, updateTransaction)
    .delete(protect, deleteTransaction);

module.exports = router;
