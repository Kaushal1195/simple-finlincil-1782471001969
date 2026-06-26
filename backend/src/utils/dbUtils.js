const pool = require('../db');

/**
 * Helper function to get the ID of a transaction type by its name.
 * @param {string} typeName - The name of the transaction type (e.g., 'Income', 'Expense', 'Transfer').
 * @returns {Promise<number>} The ID of the transaction type.
 * @throws {Error} If the transaction type is not found.
 */
async function getTransactionTypeId(typeName) {
    const result = await pool.query('SELECT id FROM transaction_types WHERE type_name = $1', [typeName]);
    if (result.rows.length === 0) {
        throw new Error(`Transaction type '${typeName}' not found.`);
    }
    return result.rows[0].id;
}

/**
 * Helper function to get the ID of an account type by its name.
 * @param {string} typeName - The name of the account type (e.g., 'Checking', 'Savings').
 * @returns {Promise<number>} The ID of the account type.
 * @throws {Error} If the account type is not found.
 */
async function getAccountTypeId(typeName) {
    const result = await pool.query('SELECT id FROM account_types WHERE type_name = $1', [typeName]);
    if (result.rows.length === 0) {
        throw new Error(`Account type '${typeName}' not found.`);
    }
    return result.rows[0].id;
}

/**
 * Helper function to get the ID of a budget period by its name.
 * @param {string} periodName - The name of the budget period (e.g., 'Monthly', 'Annually').
 * @returns {Promise<number>} The ID of the budget period.
 * @throws {Error} If the budget period is not found.
 */
async function getBudgetPeriodId(periodName) {
    const result = await pool.query('SELECT id FROM budget_periods WHERE period_name = $1', [periodName]);
    if (result.rows.length === 0) {
        throw new Error(`Budget period '${periodName}' not found.`);
    }
    return result.rows[0].id;
}

/**
 * Helper function to get the ID of a notification type by its name.
 * @param {string} typeName - The name of the notification type (e.g., 'Bill Reminder', 'Budget Overrun').
 * @returns {Promise<number>} The ID of the notification type.
 * @throws {Error} If the notification type is not found.
 */
async function getNotificationTypeId(typeName) {
    const result = await pool.query('SELECT id FROM notification_types WHERE type_name = $1', [typeName]);
    if (result.rows.length === 0) {
        throw new Error(`Notification type '${typeName}' not found.`);
    }
    return result.rows[0].id;
}

module.exports = {
    getTransactionTypeId,
    getAccountTypeId,
    getBudgetPeriodId,
    getNotificationTypeId,
};
