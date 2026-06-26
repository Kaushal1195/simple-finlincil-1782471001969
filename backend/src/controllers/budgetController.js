const pool = require('../db');
const { getBudgetPeriodId } = require('../utils/dbUtils');

// @desc    Get all budgets for a user
// @route   GET /api/budgets
// @access  Private
const getBudgets = async (req, res) => {
    try {
        const { id: userId } = req.user;
        const result = await pool.query(
            `SELECT
                b.id,
                c.name AS category_name,
                c.id AS category_id,
                b.budget_amount,
                b.start_date,
                b.end_date,
                bp.period_name AS budget_period,
                b.created_at,
                b.updated_at
            FROM budgets b
            JOIN categories c ON b.category_id = c.id
            JOIN budget_periods bp ON b.budget_period_id = bp.id
            WHERE b.user_id = $1
            ORDER BY b.start_date DESC`,
            [userId]
        );

        // For each budget, calculate current spending and remaining budget
        const budgetsWithSpending = await Promise.all(result.rows.map(async (budget) => {
            const spendingResult = await pool.query(
                `SELECT COALESCE(SUM(t.amount), 0) AS total_spending
                FROM transactions t
                JOIN categories c ON t.category_id = c.id
                JOIN transaction_types tt ON c.transaction_type_id = tt.id
                WHERE t.user_id = $1
                AND t.category_id = $2
                AND t.transaction_date >= $3
                AND t.transaction_date <= $4
                AND tt.type_name = 'Expense'`, // Only sum expenses against budget
                [userId, budget.category_id, budget.start_date, budget.end_date]
            );
            const totalSpending = parseFloat(spendingResult.rows[0].total_spending);
            const remainingBudget = parseFloat(budget.budget_amount) - totalSpending;

            return {
                ...budget,
                total_spending: totalSpending,
                remaining_budget: remainingBudget,
                is_over_budget: remainingBudget < 0
            };
        }));

        res.status(200).json(budgetsWithSpending);
    } catch (error) {
        console.error('Error fetching budgets:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get a single budget by ID
// @route   GET /api/budgets/:id
// @access  Private
const getBudgetById = async (req, res) => {
    try {
        const { id: userId } = req.user;
        const { id: budgetId } = req.params;

        const result = await pool.query(
            `SELECT
                b.id,
                c.name AS category_name,
                c.id AS category_id,
                b.budget_amount,
                b.start_date,
                b.end_date,
                bp.period_name AS budget_period,
                b.created_at,
                b.updated_at
            FROM budgets b
            JOIN categories c ON b.category_id = c.id
            JOIN budget_periods bp ON b.budget_period_id = bp.id
            WHERE b.id = $1 AND b.user_id = $2`,
            [budgetId, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Budget not found or not authorized' });
        }

        const budget = result.rows[0];

        // Calculate current spending and remaining budget for this specific budget
        const spendingResult = await pool.query(
            `SELECT COALESCE(SUM(t.amount), 0) AS total_spending
            FROM transactions t
            JOIN categories c ON t.category_id = c.id
            JOIN transaction_types tt ON c.transaction_type_id = tt.id
            WHERE t.user_id = $1
            AND t.category_id = $2
            AND t.transaction_date >= $3
            AND t.transaction_date <= $4
            AND tt.type_name = 'Expense'`,
            [userId, budget.category_id, budget.start_date, budget.end_date]
        );
        const totalSpending = parseFloat(spendingResult.rows[0].total_spending);
        const remainingBudget = parseFloat(budget.budget_amount) - totalSpending;

        res.status(200).json({
            ...budget,
            total_spending: totalSpending,
            remaining_budget: remainingBudget,
            is_over_budget: remainingBudget < 0
        });
    } catch (error) {
        console.error('Error fetching budget by ID:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Create a new budget
// @route   POST /api/budgets
// @access  Private
const createBudget = async (req, res) => {
    const { category_id, budget_amount, start_date, end_date, budget_period } = req.body;
    const { id: userId } = req.user;

    if (!category_id || !budget_amount || !start_date || !end_date || !budget_period) {
        return res.status(400).json({ message: 'Please include all required fields: category_id, budget_amount, start_date, end_date, budget_period' });
    }
    if (isNaN(parseFloat(budget_amount)) || parseFloat(budget_amount) <= 0) {
        return res.status(400).json({ message: 'Budget amount must be a positive number.' });
    }
    if (new Date(start_date) > new Date(end_date)) {
        return res.status(400).json({ message: 'Start date cannot be after end date.' });
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // Verify category belongs to the user or is system-defined
        const categoryCheck = await client.query('SELECT id FROM categories WHERE id = $1 AND (user_id = $2 OR is_system_defined = TRUE)', [category_id, userId]);
        if (categoryCheck.rows.length === 0) {
            throw new Error('Category not found or not authorized.');
        }

        const budgetPeriodId = await getBudgetPeriodId(budget_period);

        const result = await client.query(
            `INSERT INTO budgets (user_id, category_id, budget_amount, start_date, end_date, budget_period_id)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING id, category_id, budget_amount, start_date, end_date, created_at`,
            [userId, category_id, budget_amount, start_date, end_date, budgetPeriodId]
        );

        await client.query('COMMIT');
        res.status(201).json({
            message: 'Budget created successfully',
            budget: { ...result.rows[0], budget_period }
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error creating budget:', error);
        if (error.code === '23P01') { // Exclusion constraint violation (unique_budget_period_per_category)
            return res.status(400).json({ message: 'An overlapping budget already exists for this category and period.' });
        }
        res.status(400).json({ message: error.message || 'Server error' });
    } finally {
        client.release();
    }
};

// @desc    Update a budget
// @route   PUT /api/budgets/:id
// @access  Private
const updateBudget = async (req, res) => {
    const { id: userId } = req.user;
    const { id: budgetId } = req.params;
    const { category_id, budget_amount, start_date, end_date, budget_period } = req.body;

    if (!category_id && !budget_amount && !start_date && !end_date && !budget_period) {
        return res.status(400).json({ message: 'No fields provided for update.' });
    }
    if (budget_amount !== undefined && (isNaN(parseFloat(budget_amount)) || parseFloat(budget_amount) <= 0)) {
        return res.status(400).json({ message: 'Budget amount must be a positive number.' });
    }
    if (start_date && end_date && new Date(start_date) > new Date(end_date)) {
        return res.status(400).json({ message: 'Start date cannot be after end date.' });
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // Get current budget details
        const currentBudgetResult = await client.query(
            'SELECT category_id, start_date, end_date FROM budgets WHERE id = $1 AND user_id = $2',
            [budgetId, userId]
        );
        if (currentBudgetResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ message: 'Budget not found or not authorized' });
        }
        const currentBudget = currentBudgetResult.rows[0];

        let newCategoryId = category_id || currentBudget.category_id;
        let newStartDate = start_date || currentBudget.start_date;
        let newEndDate = end_date || currentBudget.end_date;
        let newBudgetPeriodId = null;

        // Verify new category if provided
        if (category_id) {
            const categoryCheck = await client.query('SELECT id FROM categories WHERE id = $1 AND (user_id = $2 OR is_system_defined = TRUE)', [category_id, userId]);
            if (categoryCheck.rows.length === 0) {
                throw new Error('New category not found or not authorized.');
            }
        }

        if (budget_period) {
            newBudgetPeriodId = await getBudgetPeriodId(budget_period);
        }

        const updateFields = [];
        const updateValues = [budgetId, userId];
        let paramIndex = 3;

        if (category_id !== undefined) {
            updateFields.push(`category_id = $${paramIndex++}`);
            updateValues.push(category_id);
        }
        if (budget_amount !== undefined) {
            updateFields.push(`budget_amount = $${paramIndex++}`);
            updateValues.push(budget_amount);
        }
        if (start_date !== undefined) {
            updateFields.push(`start_date = $${paramIndex++}`);
            updateValues.push(start_date);
        }
        if (end_date !== undefined) {
            updateFields.push(`end_date = $${paramIndex++}`);
            updateValues.push(end_date);
        }
        if (newBudgetPeriodId !== null) {
            updateFields.push(`budget_period_id = $${paramIndex++}`);
            updateValues.push(newBudgetPeriodId);
        }

        if (updateFields.length === 0) {
            await client.query('ROLLBACK');
            return res.status(400).json({ message: 'No valid fields to update.' });
        }

        const query = `
            UPDATE budgets
            SET ${updateFields.join(', ')}, updated_at = NOW()
            WHERE id = $1 AND user_id = $2
            RETURNING id, category_id, budget_amount, start_date, end_date, updated_at
        `;

        const result = await client.query(query, updateValues);

        await client.query('COMMIT');
        res.status(200).json({
            message: 'Budget updated successfully',
            budget: { ...result.rows[0], budget_period: budget_period || (await pool.query('SELECT period_name FROM budget_periods WHERE id = $1', [result.rows[0].budget_period_id])).rows[0].period_name }
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error updating budget:', error);
        if (error.code === '23P01') { // Exclusion constraint violation (unique_budget_period_per_category)
            return res.status(400).json({ message: 'An overlapping budget already exists for this category and period.' });
        }
        res.status(400).json({ message: error.message || 'Server error' });
    } finally {
        client.release();
    }
};

// @desc    Delete a budget
// @route   DELETE /api/budgets/:id
// @access  Private
const deleteBudget = async (req, res) => {
    const { id: userId } = req.user;
    const { id: budgetId } = req.params;

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const result = await client.query(
            'DELETE FROM budgets WHERE id = $1 AND user_id = $2 RETURNING id',
            [budgetId, userId]
        );

        if (result.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ message: 'Budget not found or not authorized' });
        }

        await client.query('COMMIT');
        res.status(200).json({ message: 'Budget deleted successfully', id: budgetId });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error deleting budget:', error);
        res.status(500).json({ message: 'Server error' });
    } finally {
        client.release();
    }
};

module.exports = {
    getBudgets,
    getBudgetById,
    createBudget,
    updateBudget,
    deleteBudget,
};
