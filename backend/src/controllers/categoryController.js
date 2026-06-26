const pool = require('../db');
const { getTransactionTypeId } = require('../utils/dbUtils');

// @desc    Get all categories for a user (including system-defined)
// @route   GET /api/categories
// @access  Private
const getCategories = async (req, res) => {
    try {
        const { id: userId } = req.user;
        const result = await pool.query(
            `SELECT
                c.id,
                c.name,
                tt.type_name AS transaction_type,
                c.is_system_defined,
                c.created_at,
                c.updated_at
            FROM categories c
            JOIN transaction_types tt ON c.transaction_type_id = tt.id
            WHERE c.user_id = $1 OR c.is_system_defined = TRUE
            ORDER BY c.is_system_defined DESC, c.name`,
            [userId]
        );
        res.status(200).json(result.rows);
    } catch (error) {
        console.error('Error fetching categories:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get a single category by ID
// @route   GET /api/categories/:id
// @access  Private
const getCategoryById = async (req, res) => {
    try {
        const { id: userId } = req.user;
        const { id: categoryId } = req.params;

        const result = await pool.query(
            `SELECT
                c.id,
                c.name,
                tt.type_name AS transaction_type,
                c.is_system_defined,
                c.created_at,
                c.updated_at
            FROM categories c
            JOIN transaction_types tt ON c.transaction_type_id = tt.id
            WHERE c.id = $1 AND (c.user_id = $2 OR c.is_system_defined = TRUE)`,
            [categoryId, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Category not found or not authorized' });
        }

        res.status(200).json(result.rows[0]);
    } catch (error) {
        console.error('Error fetching category by ID:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Create a new user-defined category
// @route   POST /api/categories
// @access  Private
const createCategory = async (req, res) => {
    const { name, transaction_type } = req.body;
    const { id: userId } = req.user;

    if (!name || !transaction_type) {
        return res.status(400).json({ message: 'Please include all required fields: name, transaction_type' });
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const transactionTypeId = await getTransactionTypeId(transaction_type);

        const result = await client.query(
            `INSERT INTO categories (user_id, name, transaction_type_id, is_system_defined)
            VALUES ($1, $2, $3, FALSE) RETURNING id, name, created_at`,
            [userId, name, transactionTypeId]
        );

        await client.query('COMMIT');
        res.status(201).json({
            message: 'Category created successfully',
            category: { ...result.rows[0], transaction_type, is_system_defined: false }
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error creating category:', error);
        if (error.code === '23505') { // Unique violation
            return res.status(400).json({ message: 'A category with this name already exists for your user.' });
        }
        res.status(500).json({ message: 'Server error' });
    } finally {
        client.release();
    }
};

// @desc    Update a user-defined category
// @route   PUT /api/categories/:id
// @access  Private
const updateCategory = async (req, res) => {
    const { id: userId } = req.user;
    const { id: categoryId } = req.params;
    const { name, transaction_type } = req.body;

    if (!name && !transaction_type) {
        return res.status(400).json({ message: 'No fields provided for update.' });
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // First, check if the category exists and belongs to the user and is not system-defined
        const checkResult = await client.query(
            'SELECT is_system_defined FROM categories WHERE id = $1 AND user_id = $2',
            [categoryId, userId]
        );

        if (checkResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ message: 'Category not found or not authorized to update.' });
        }
        if (checkResult.rows[0].is_system_defined) {
            await client.query('ROLLBACK');
            return res.status(403).json({ message: 'Cannot update system-defined categories.' });
        }

        let transactionTypeId = null;
        if (transaction_type) {
            transactionTypeId = await getTransactionTypeId(transaction_type);
        }

        const updateFields = [];
        const updateValues = [categoryId, userId];
        let paramIndex = 3;

        if (name !== undefined) {
            updateFields.push(`name = $${paramIndex++}`);
            updateValues.push(name);
        }
        if (transactionTypeId !== null) {
            updateFields.push(`transaction_type_id = $${paramIndex++}`);
            updateValues.push(transactionTypeId);
        }

        if (updateFields.length === 0) {
            await client.query('ROLLBACK');
            return res.status(400).json({ message: 'No valid fields to update.' });
        }

        const query = `
            UPDATE categories
            SET ${updateFields.join(', ')}, updated_at = NOW()
            WHERE id = $1 AND user_id = $2 AND is_system_defined = FALSE
            RETURNING id, name, updated_at
        `;

        const result = await client.query(query, updateValues);

        await client.query('COMMIT');
        res.status(200).json({
            message: 'Category updated successfully',
            category: { ...result.rows[0], transaction_type: transaction_type || (await pool.query('SELECT type_name FROM transaction_types WHERE id = $1', [result.rows[0].transaction_type_id])).rows[0].type_name }
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error updating category:', error);
        if (error.code === '23505') { // Unique violation
            return res.status(400).json({ message: 'A category with this name already exists for your user.' });
        }
        res.status(500).json({ message: 'Server error' });
    } finally {
        client.release();
    }
};

// @desc    Delete a user-defined category
// @route   DELETE /api/categories/:id
// @access  Private
const deleteCategory = async (req, res) => {
    const { id: userId } = req.user;
    const { id: categoryId } = req.params;

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // First, check if the category exists and belongs to the user and is not system-defined
        const checkResult = await client.query(
            'SELECT is_system_defined FROM categories WHERE id = $1 AND user_id = $2',
            [categoryId, userId]
        );

        if (checkResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ message: 'Category not found or not authorized to delete.' });
        }
        if (checkResult.rows[0].is_system_defined) {
            await client.query('ROLLBACK');
            return res.status(403).json({ message: 'Cannot delete system-defined categories.' });
        }

        // Check for associated transactions
        const transactionCheck = await client.query(
            'SELECT COUNT(*) FROM transactions WHERE category_id = $1',
            [categoryId]
        );
        if (parseInt(transactionCheck.rows[0].count) > 0) {
            await client.query('ROLLBACK');
            return res.status(400).json({ message: 'Cannot delete category with associated transactions. Please re-categorize transactions first.' });
        }

        // Check for associated budgets
        const budgetCheck = await client.query(
            'SELECT COUNT(*) FROM budgets WHERE category_id = $1',
            [categoryId]
        );
        if (parseInt(budgetCheck.rows[0].count) > 0) {
            await client.query('ROLLBACK');
            return res.status(400).json({ message: 'Cannot delete category with associated budgets. Please delete budgets first.' });
        }

        const result = await client.query(
            'DELETE FROM categories WHERE id = $1 AND user_id = $2 AND is_system_defined = FALSE RETURNING id',
            [categoryId, userId]
        );

        await client.query('COMMIT');
        res.status(200).json({ message: 'Category deleted successfully', id: categoryId });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error deleting category:', error);
        res.status(500).json({ message: 'Server error' });
    } finally {
        client.release();
    }
};

module.exports = {
    getCategories,
    getCategoryById,
    createCategory,
    updateCategory,
    deleteCategory,
};
