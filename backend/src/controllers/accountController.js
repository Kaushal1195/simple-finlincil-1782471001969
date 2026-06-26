const pool = require('../db');
const { getAccountTypeId } = require('../utils/dbUtils');

// @desc    Get all accounts for a user
// @route   GET /api/accounts
// @access  Private
const getAccounts = async (req, res) => {
    try {
        const { id: userId } = req.user;
        const result = await pool.query(
            `SELECT
                a.id,
                a.name,
                at.type_name AS account_type,
                a.initial_balance,
                a.current_balance,
                a.is_active,
                a.created_at,
                a.updated_at
            FROM accounts a
            JOIN account_types at ON a.account_type_id = at.id
            WHERE a.user_id = $1
            ORDER BY a.name`,
            [userId]
        );
        res.status(200).json(result.rows);
    } catch (error) {
        console.error('Error fetching accounts:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get a single account by ID
// @route   GET /api/accounts/:id
// @access  Private
const getAccountById = async (req, res) => {
    try {
        const { id: userId } = req.user;
        const { id: accountId } = req.params;

        const result = await pool.query(
            `SELECT
                a.id,
                a.name,
                at.type_name AS account_type,
                a.initial_balance,
                a.current_balance,
                a.is_active,
                a.created_at,
                a.updated_at
            FROM accounts a
            JOIN account_types at ON a.account_type_id = at.id
            WHERE a.id = $1 AND a.user_id = $2`,
            [accountId, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Account not found or not authorized' });
        }

        res.status(200).json(result.rows[0]);
    } catch (error) {
        console.error('Error fetching account by ID:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Create a new account
// @route   POST /api/accounts
// @access  Private
const createAccount = async (req, res) => {
    const { name, account_type, initial_balance } = req.body;
    const { id: userId } = req.user;

    if (!name || !account_type || initial_balance === undefined || initial_balance === null) {
        return res.status(400).json({ message: 'Please include all required fields: name, account_type, initial_balance' });
    }

    // Input validation for initial_balance
    const parsedInitialBalance = parseFloat(initial_balance);
    if (isNaN(parsedInitialBalance) || parsedInitialBalance < 0) {
        return res.status(400).json({ message: 'Initial balance must be a non-negative number.' });
    }

    const client = await pool.connect(); // Acquire a client from the pool
    try {
        await client.query('BEGIN'); // Start transaction

        // Get account_type_id
        const accountTypeId = await getAccountTypeId(account_type);

        // Insert new account
        const result = await client.query(
            `INSERT INTO accounts (user_id, name, account_type_id, initial_balance, current_balance)
             VALUES ($1, $2, $3, $4, $4) RETURNING id, name, initial_balance, current_balance, created_at`,
            [userId, name, accountTypeId, parsedInitialBalance]
        );

        await client.query('COMMIT'); // Commit transaction

        const newAccount = result.rows[0];
        res.status(201).json({
            id: newAccount.id,
            name: newAccount.name,
            account_type: account_type, // Return the type name for convenience
            initial_balance: newAccount.initial_balance,
            current_balance: newAccount.current_balance,
            created_at: newAccount.created_at,
            message: 'Account created successfully'
        });

    } catch (error) {
        await client.query('ROLLBACK'); // Rollback transaction on error
        console.error('Error creating account:', error);
        if (error.message.includes('Account type')) { // Specific error from getAccountTypeId
            return res.status(400).json({ message: error.message });
        }
        res.status(500).json({ message: 'Server error' });
    } finally {
        client.release(); // Release the client back to the pool
    }
};

module.exports = {
    getAccounts,
    getAccountById,
    createAccount,
};
