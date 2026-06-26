const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
    getAccounts,
    getAccountById,
    createAccount,
    updateAccount,
    deleteAccount,
} = require('../controllers/accountController');

router.route('/')
    .get(protect, getAccounts)
    .post(protect, createAccount);

router.route('/:id')
    .get(protect, getAccountById)
    .put(protect, updateAccount)
    .delete(protect, deleteAccount);

module.exports = router;
