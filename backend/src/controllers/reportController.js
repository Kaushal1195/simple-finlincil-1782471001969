const pool = require('../db');

// @desc    Get dashboard summary (total income, total expenses, net balance)
// @route   GET /api/reports/summary
// @access  Private
const getDashboardSummary = async (req, res) => {
    try {
        const { id: userId } = req.user;
        const { start_date, end_date } = req.query; // Optional date range

        let dateFilter = '';
        const queryParams = [userId];
        let paramIndex = 2;

        if (start_date && end_date) {
            dateFilter = `AND transaction_date BETWEEN $${paramIndex++} AND $${paramIndex++}`;
            queryParams.push(start_date, end_date);
        } else if (start_date) {
            dateFilter = `AND transaction_date >= $${paramIndex++}`;
            queryParams.push(start_date);
        } else if (end_date) {
            dateFilter = `AND transaction_date <= $${paramIndex++}`;
            queryParams.push(end_date);
        }

        // Total Income
        const incomeResult = await pool.query(
            `SELECT COALESCE(SUM(t.amount), 0) AS total_income
            FROM transactions t
            JOIN transaction_types tt ON t.transaction_type_id = tt.id
            WHERE t.user_id = $1 AND tt.type_name = 'Income' ${dateFilter}`,
            queryParams
        );
        const totalIncome = parseFloat(incomeResult.rows[0].total_income);

        // Total Expenses
        const expenseResult = await pool.query(
            `SELECT COALESCE(SUM(t.amount), 0) AS total_expenses
            FROM transactions t
            JOIN transaction_types tt ON t.transaction_type_id = tt.id
            WHERE t.user_id = $1 AND tt.type_name = 'Expense' ${dateFilter}`,
            queryParams
        );
        const totalExpenses = parseFloat(expenseResult.rows[0].total_expenses);

        // Net Balance (Income - Expenses for the period)
        const netBalance = totalIncome - totalExpenses;

        // Current total balance across all active accounts
        const currentTotalBalanceResult = await pool.query(
            `SELECT COALESCE(SUM(current_balance), 0) AS current_total_balance
            FROM accounts
            WHERE user_id = $1 AND is_active = TRUE`,
            [userId]
        );
        const currentTotalBalance = parseFloat(currentTotalBalanceResult.rows[0].current_total_balance);

        res.status(200).json({
            total_income: totalIncome,
            total_expenses: totalExpenses,
            net_balance: netBalance,
            current_total_account_balance: currentTotalBalance,
            period_start_date: start_date,
            period_end_date: end_date
        });
    } catch (error) {
        console.error('Error fetching dashboard summary:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get spending trends by category over time
// @route   GET /api/reports/spending-by-category
// @access  Private
const getSpendingByCategory = async (req, res) => {
    try {
        const { id: userId } = req.user;
        const { start_date, end_date, group_by = 'month' } = req.query; // group_by: 'day', 'week', 'month', 'year'

        let dateTruncFormat;
        switch (group_by.toLowerCase()) {
            case 'day':
                dateTruncFormat = 'YYYY-MM-DD';
                break;
            case 'week':
                dateTruncFormat = 'YYYY-WW'; // ISO week number
                break;
            case 'month':
                dateTruncFormat = 'YYYY-MM';
                break;
            case 'year':
                dateTruncFormat = 'YYYY';
                break;
            default:
                dateTruncFormat = 'YYYY-MM'; // Default to month
        }

        let dateFilter = '';
        const queryParams = [userId];
        let paramIndex = 2;

        if (start_date && end_date) {
            dateFilter = `AND t.transaction_date BETWEEN $${paramIndex++} AND $${paramIndex++}`;
            queryParams.push(start_date, end_date);
        } else if (start_date) {
            dateFilter = `AND t.transaction_date >= $${paramIndex++}`;
            queryParams.push(start_date);
        } else if (end_date) {
            dateFilter = `AND t.transaction_date <= $${paramIndex++}`;
            queryParams.push(end_date);
        }

        const result = await pool.query(
            `SELECT
                TO_CHAR(t.transaction_date, '${dateTruncFormat}') AS period,
                c.name AS category_name,
                COALESCE(SUM(t.amount), 0) AS total_spent
            FROM transactions t
            JOIN categories c ON t.category_id = c.id
            JOIN transaction_types tt ON c.transaction_type_id = tt.id
            WHERE t.user_id = $1 AND tt.type_name = 'Expense' ${dateFilter}
            GROUP BY period, c.name
            ORDER BY period, c.name`,
            queryParams
        );

        // Format the output for easier consumption (e.g., group by period)
        const formattedResult = result.rows.reduce((acc, row) => {
            const { period, category_name, total_spent } = row;
            if (!acc[period]) {
                acc[period] = { period, categories: [] };
            }
            acc[period].categories.push({ category_name, total_spent: parseFloat(total_spent) });
            return acc;
        }, {});

        res.status(200).json(Object.values(formattedResult));
    } catch (error) {
        console.error('Error fetching spending by category report:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get budget adherence report
// @route   GET /api/reports/budget-adherence
// @access  Private
const getBudgetAdherence = async (req, res) => {
    try {
        const { id: userId } = req.user;
        const { start_date, end_date } = req.query; // Optional date range for filtering budgets

        let budgetDateFilter = '';
        const queryParams = [userId];
        let paramIndex = 2;

        if (start_date && end_date) {
            budgetDateFilter = `AND b.start_date <= $${paramIndex++} AND b.end_date >= $${paramIndex++}`;
            queryParams.push(end_date, start_date); // Budgets that are active within the requested range
        } else if (start_date) {
            budgetDateFilter = `AND b.end_date >= $${paramIndex++}`;
            queryParams.push(start_date);
        } else if (end_date) {
            budgetDateFilter = `AND b.start_date <= $${paramIndex++}`;
            queryParams.push(end_date);
        }

        const budgetsResult = await pool.query(
            `SELECT
                b.id AS budget_id,
                c.name AS category_name,
                b.budget_amount,
                b.start_date,
                b.end_date,
                bp.period_name AS budget_period
            FROM budgets b
            JOIN categories c ON b.category_id = c.id
            JOIN budget_periods bp ON b.budget_period_id = bp.id
            WHERE b.user_id = $1 ${budgetDateFilter}
            ORDER BY b.start_date DESC`,
            queryParams
        );

        const reportData = await Promise.all(budgetsResult.rows.map(async (budget) => {
            // Calculate spending for the budget's specific period
            const spendingResult = await pool.query(
                `SELECT COALESCE(SUM(t.amount), 0) AS total_spending
                FROM transactions t
                JOIN categories cat ON t.category_id = cat.id
                JOIN transaction_types tt ON cat.transaction_type_id = tt.id
                WHERE t.user_id = $1
                AND t.category_id = $2
                AND t.transaction_date >= $3
                AND t.transaction_date <= $4
                AND tt.type_name = 'Expense'`, // Only sum expenses against budget
                [userId, budget.category_name, budget.start_date, budget.end_date]
            );
            const totalSpending = parseFloat(spendingResult.rows[0].total_spending);
            const remainingBudget = parseFloat(budget.budget_amount) - totalSpending;

            return {
                budget_id: budget.budget_id,
                category_name: budget.category_name,
                budget_amount: parseFloat(budget.budget_amount),
                total_spending: totalSpending,
                remaining_budget: remainingBudget,
                is_over_budget: remainingBudget < 0,
                start_date: budget.start_date,
                end_date: budget.end_date,
                budget_period: budget.budget_period
            };
        }));

        res.status(200).json(reportData);
    } catch (error) {
        console.error('Error fetching budget adherence report:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Export transactions to CSV
// @route   GET /api/reports/export-transactions-csv
// @access  Private
const exportTransactionsCSV = async (req, res) => {
    try {
        const { id: userId } = req.user;
        const { account_id, category_id, type, start_date, end_date } = req.query;

        let query = `
            SELECT
                t.transaction_date AS "Date",
                a.name AS "AccountName",
                c.name AS "CategoryName",
                tt.type_name AS "TransactionType",
                t.amount AS "Amount",
                t.description AS "Description",
                t.is_reconciled AS "IsReconciled"
            FROM transactions t
            JOIN accounts a ON t.account_id = a.id
            JOIN categories c ON t.category_id = c.id
            JOIN transaction_types tt ON t.transaction_type_id = tt.id
            WHERE t.user_id = $1
        `;
        const queryParams = [userId];
        let paramIndex = 2;

        if (account_id) {
            query += ` AND t.account_id = $${paramIndex++}`;
            queryParams.push(account_id);
        }
        if (category_id) {
            query += ` AND t.category_id = $${paramIndex++}`;
            queryParams.push(category_id);
        }
        if (type) {
            query += ` AND tt.type_name = $${paramIndex++}`;
            queryParams.push(type);
        }
        if (start_date) {
            query += ` AND t.transaction_date >= $${paramIndex++}`;
            queryParams.push(start_date);
        }
        if (end_date) {
            query += ` AND t.transaction_date <= $${paramIndex++}`;
            queryParams.push(end_date);
        }

        query += ` ORDER BY t.transaction_date DESC, t.created_at DESC`;

        const result = await pool.query(query, queryParams);
        const transactions = result.rows;

        if (transactions.length === 0) {
            return res.status(404).json({ message: 'No transactions found for the specified criteria.' });
        }

        // Generate CSV string
        const headers = Object.keys(transactions[0]);
        const csvRows = [
            headers.join(','), // Header row
            ...transactions.map(row =>
                headers.map(fieldName => {
                    const value = row[fieldName];
                    // Handle commas and quotes in CSV values
                    if (value === null || value === undefined) return '';
                    const stringValue = String(value);
                    if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n')) {
                        return `"${stringValue.replace(/"/g, '""')}"`;
                    }
                    return stringValue;
                }).join(',')
            )
        ];

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename="transactions_export.csv"');
        res.status(200).send(csvRows.join('\n'));

    } catch (error) {
        console.error('Error exporting transactions to CSV:', error);
        res.status(500).json({ message: 'Server error' });
    }
};


module.exports = {
    getDashboardSummary,
    getSpendingByCategory,
    getBudgetAdherence,
    exportTransactionsCSV,
};
