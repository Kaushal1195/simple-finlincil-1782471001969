const pool = require('../db');
const { getTransactionTypeId } = require('../utils/dbUtils');
const csv = require('csv-parser');
const { Readable } = require('stream');

// Helper to update account balance
async function updateAccountBalance(client, accountId, amount, transactionType, isNewTransaction = true, oldAmount = 0, oldTransactionType = null) {
    let balanceChange = 0;

    // Calculate change from old transaction if updating
    if (!isNewTransaction && oldTransactionType) {
        if (oldTransactionType === 'Income') {
            balanceChange -= parseFloat(oldAmount);
        } else if (oldTransactionType === 'Expense' || oldTransactionType === 'Transfer') {
            balanceChange += parseFloat(oldAmount);
        }
    }

    // Calculate change from new transaction
    if (transactionType === 'Income') {
        balanceChange += parseFloat(amount);
    } else if (transactionType === 'Expense' || transactionType === 'Transfer') {
        balanceChange -= parseFloat(amount);
    } else {
        throw new Error(`Unsupported transaction type for balance update: ${transactionType}`);
    }

    if (balanceChange !== 0) {
        await client.query(
            'UPDATE accounts SET current_balance = current_balance + $1, updated_at = NOW() WHERE id = $2',
            [balanceChange, accountId]
        );
    }
}

// @desc    Get all transactions for a user
// @route   GET /api/transactions
// @access  Private
const getTransactions = async (req, res) => {
    try {
        const { id: userId } = req.user;
        const { account_id, category_id, type, start_date, end_date, limit = 100, offset = 0 } = req.query;

        let query = `
            SELECT
                t.id,
                t.amount,
                t.description,
                t.transaction_date,
                t.is_reconciled,
                t.created_at,
                t.updated_at,
                a.name AS account_name,
                at.type_name AS account_type,
                c.name AS category_name,
                tt.type_name AS transaction_type
            FROM transactions t
            JOIN accounts a ON t.account_id = a.id
            JOIN account_types at ON a.account_type_id = at.id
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

        query += ` ORDER BY t.transaction_date DESC, t.created_at DESC LIMIT $${paramIndex++} OFFSET $${paramIndex++}`;
        queryParams.push(limit, offset);

        const result = await pool.query(query, queryParams);
        res.status(200).json(result.rows);
    } catch (error) {
        console.error('Error fetching transactions:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get a single transaction by ID
// @route   GET /api/transactions/:id
// @access  Private
const getTransactionById = async (req, res) => {
    try {
        const { id: userId } = req.user;
        const { id: transactionId } = req.params;

        const result = await pool.query(
            `SELECT
                t.id,
                t.amount,
                t.description,
                t.transaction_date,
                t.is_reconciled,
                t.created_at,
                t.updated_at,
                a.name AS account_name,
                a.id AS account_id,
                c.name AS category_name,
                c.id AS category_id,
                tt.type_name AS transaction_type,
                tt.id AS transaction_type_id
            FROM transactions t
            JOIN accounts a ON t.account_id = a.id
            JOIN categories c ON t.category_id = c.id
            JOIN transaction_types tt ON t.transaction_type_id = tt.id
            WHERE t.id = $1 AND t.user_id = $2`,
            [transactionId, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Transaction not found or not authorized' });
        }

        res.status(200).json(result.rows[0]);
    } catch (error) {
        console.error('Error fetching transaction by ID:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Create a new transaction
// @route   POST /api/transactions
// @access  Private
const createTransaction = async (req, res) => {
    const { account_id, category_id, amount, description, transaction_date, is_reconciled = false } = req.body;
    const { id: userId } = req.user;

    if (!account_id || !category_id || !amount || !transaction_date) {
        return res.status(400).json({ message: 'Please include all required fields: account_id, category_id, amount, transaction_date' });
    }
    if (isNaN(parseFloat(amount)) || parseFloat(amount) <= 0) {
        return res.status(400).json({ message: 'Amount must be a positive number.' });
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // Verify account and category belong to the user
        const accountCheck = await client.query('SELECT id FROM accounts WHERE id = $1 AND user_id = $2', [account_id, userId]);
        if (accountCheck.rows.length === 0) {
            throw new Error('Account not found or not authorized.');
        }

        const categoryCheck = await client.query('SELECT id, transaction_type_id FROM categories WHERE id = $1 AND (user_id = $2 OR is_system_defined = TRUE)', [category_id, userId]);
        if (categoryCheck.rows.length === 0) {
            throw new Error('Category not found or not authorized.');
        }
        const transactionTypeId = categoryCheck.rows[0].transaction_type_id;

        const transactionTypeResult = await client.query('SELECT type_name FROM transaction_types WHERE id = $1', [transactionTypeId]);
        const transactionTypeName = transactionTypeResult.rows[0].type_name;

        const result = await client.query(
            `INSERT INTO transactions (user_id, account_id, category_id, transaction_type_id, amount, description, transaction_date, is_reconciled)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING id, account_id, category_id, amount, description, transaction_date, is_reconciled, created_at`,
            [userId, account_id, category_id, transactionTypeId, amount, description, transaction_date, is_reconciled]
        );

        // Update account balance
        await updateAccountBalance(client, account_id, amount, transactionTypeName);

        await client.query('COMMIT');
        res.status(201).json({
            message: 'Transaction created successfully',
            transaction: { ...result.rows[0], transaction_type: transactionTypeName }
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error creating transaction:', error);
        res.status(400).json({ message: error.message || 'Server error' });
    } finally {
        client.release();
    }
};

// @desc    Update a transaction
// @route   PUT /api/transactions/:id
// @access  Private
const updateTransaction = async (req, res) => {
    const { id: userId } = req.user;
    const { id: transactionId } = req.params;
    const { account_id, category_id, amount, description, transaction_date, is_reconciled } = req.body;

    if (!account_id && !category_id && !amount && !description && !transaction_date && is_reconciled === undefined) {
        return res.status(400).json({ message: 'No fields provided for update.' });
    }
    if (amount !== undefined && (isNaN(parseFloat(amount)) || parseFloat(amount) <= 0)) {
        return res.status(400).json({ message: 'Amount must be a positive number.' });
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // Get current transaction details for balance adjustment
        const currentTransactionResult = await client.query(
            `SELECT t.account_id, t.amount, tt.type_name AS transaction_type
            FROM transactions t
            JOIN transaction_types tt ON t.transaction_type_id = tt.id
            WHERE t.id = $1 AND t.user_id = $2`,
            [transactionId, userId]
        );

        if (currentTransactionResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ message: 'Transaction not found or not authorized' });
        }
        const oldTransaction = currentTransactionResult.rows[0];
        const oldAccountId = oldTransaction.account_id;
        const oldAmount = oldTransaction.amount;
        const oldTransactionType = oldTransaction.transaction_type;

        let newAccountId = account_id || oldAccountId;
        let newTransactionTypeId = null;
        let newTransactionTypeName = oldTransactionType;

        // Verify new account and category if provided
        if (account_id) {
            const accountCheck = await client.query('SELECT id FROM accounts WHERE id = $1 AND user_id = $2', [account_id, userId]);
            if (accountCheck.rows.length === 0) {
                throw new Error('New account not found or not authorized.');
            }
        }
        if (category_id) {
            const categoryCheck = await client.query('SELECT id, transaction_type_id FROM categories WHERE id = $1 AND (user_id = $2 OR is_system_defined = TRUE)', [category_id, userId]);
            if (categoryCheck.rows.length === 0) {
                throw new Error('New category not found or not authorized.');
            }
            newTransactionTypeId = categoryCheck.rows[0].transaction_type_id;
            const transactionTypeResult = await client.query('SELECT type_name FROM transaction_types WHERE id = $1', [newTransactionTypeId]);
            newTransactionTypeName = transactionTypeResult.rows[0].type_name;
        } else {
            // If category_id is not updated, get the current category's transaction_type_id
            const currentCategoryResult = await client.query(
                `SELECT c.transaction_type_id, tt.type_name
                FROM categories c
                JOIN transactions t ON t.category_id = c.id
                JOIN transaction_types tt ON c.transaction_type_id = tt.id
                WHERE t.id = $1`,
                [transactionId]
            );
            newTransactionTypeId = currentCategoryResult.rows[0].transaction_type_id;
            newTransactionTypeName = currentCategoryResult.rows[0].type_name;
        }


        const updateFields = [];
        const updateValues = [transactionId, userId];
        let paramIndex = 3;

        if (account_id !== undefined) {
            updateFields.push(`account_id = $${paramIndex++}`);
            updateValues.push(account_id);
        }
        if (category_id !== undefined) {
            updateFields.push(`category_id = $${paramIndex++}`);
            updateValues.push(category_id);
            updateFields.push(`transaction_type_id = $${paramIndex++}`); // Update transaction_type_id based on new category
            updateValues.push(newTransactionTypeId);
        }
        if (amount !== undefined) {
            updateFields.push(`amount = $${paramIndex++}`);
            updateValues.push(amount);
        }
        if (description !== undefined) {
            updateFields.push(`description = $${paramIndex++}`);
            updateValues.push(description);
        }
        if (transaction_date !== undefined) {
            updateFields.push(`transaction_date = $${paramIndex++}`);
            updateValues.push(transaction_date);
        }
        if (is_reconciled !== undefined) {
            updateFields.push(`is_reconciled = $${paramIndex++}`);
            updateValues.push(is_reconciled);
        }

        if (updateFields.length === 0) {
            await client.query('ROLLBACK');
            return res.status(400).json({ message: 'No valid fields to update.' });
        }

        const query = `
            UPDATE transactions
            SET ${updateFields.join(', ')}, updated_at = NOW()
            WHERE id = $1 AND user_id = $2
            RETURNING id, account_id, category_id, amount, description, transaction_date, is_reconciled, updated_at
        `;

        const result = await client.query(query, updateValues);

        // Update account balances
        // If account_id changed, revert old account and apply to new account
        if (account_id && account_id !== oldAccountId) {
            await updateAccountBalance(client, oldAccountId, oldAmount, oldTransactionType, false, oldAmount, oldTransactionType); // Revert old transaction from old account
            await updateAccountBalance(client, newAccountId, amount || oldAmount, newTransactionTypeName); // Apply new transaction to new account
        } else {
            // If account_id is the same, just adjust the balance based on the difference
            await updateAccountBalance(client, newAccountId, amount || oldAmount, newTransactionTypeName, false, oldAmount, oldTransactionType);
        }

        await client.query('COMMIT');
        res.status(200).json({
            message: 'Transaction updated successfully',
            transaction: { ...result.rows[0], transaction_type: newTransactionTypeName }
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error updating transaction:', error);
        res.status(400).json({ message: error.message || 'Server error' });
    } finally {
        client.release();
    }
};

// @desc    Delete a transaction
// @route   DELETE /api/transactions/:id
// @access  Private
const deleteTransaction = async (req, res) => {
    const { id: userId } = req.user;
    const { id: transactionId } = req.params;

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // Get transaction details for balance adjustment
        const transactionResult = await client.query(
            `SELECT t.account_id, t.amount, tt.type_name AS transaction_type
            FROM transactions t
            JOIN transaction_types tt ON t.transaction_type_id = tt.id
            WHERE t.id = $1 AND t.user_id = $2`,
            [transactionId, userId]
        );

        if (transactionResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ message: 'Transaction not found or not authorized' });
        }
        const { account_id, amount, transaction_type } = transactionResult.rows[0];

        const result = await client.query(
            'DELETE FROM transactions WHERE id = $1 AND user_id = $2 RETURNING id',
            [transactionId, userId]
        );

        // Revert account balance
        // If it was an income, subtract. If expense/transfer, add back.
        let balanceChange = 0;
        if (transaction_type === 'Income') {
            balanceChange = -parseFloat(amount);
        } else if (transaction_type === 'Expense' || transaction_type === 'Transfer') {
            balanceChange = parseFloat(amount);
        }

        if (balanceChange !== 0) {
            await client.query(
                'UPDATE accounts SET current_balance = current_balance + $1, updated_at = NOW() WHERE id = $2',
                [balanceChange, account_id]
            );
        }

        await client.query('COMMIT');
        res.status(200).json({ message: 'Transaction deleted successfully', id: transactionId });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error deleting transaction:', error);
        res.status(500).json({ message: 'Server error' });
    } finally {
        client.release();
    }
};

// @desc    Import transactions from CSV
// @route   POST /api/transactions/import-csv
// @access  Private
const importTransactionsCSV = async (req, res) => {
    const { id: userId } = req.user;
    const { csvData } = req.body; // Expecting CSV data as a string in the request body

    if (!csvData) {
        return res.status(400).json({ message: 'Please provide CSV data in the request body.' });
    }

    const transactionsToImport = [];
    const errors = [];
    let processedRows = 0;

    const stream = Readable.from(csvData);

    stream.pipe(csv())
        .on('data', (row) => {
            processedRows++;
            // Expected CSV headers: AccountName, CategoryName, TransactionType, Amount, Description, Date, IsReconciled
            const {
                AccountName,
                CategoryName,
                TransactionType, // This is the type_name from transaction_types table
                Amount,
                Description,
                Date,
                IsReconciled
            } = row;

            if (!AccountName || !CategoryName || !TransactionType || !Amount || !Date) {
                errors.push(`Row ${processedRows}: Missing required fields. Skipping.`);
                return;
            }

            const parsedAmount = parseFloat(Amount);
            if (isNaN(parsedAmount) || parsedAmount <= 0) {
                errors.push(`Row ${processedRows}: Invalid amount '${Amount}'. Skipping.`);
                return;
            }

            const parsedDate = new Date(Date);
            if (isNaN(parsedDate.getTime())) {
                errors.push(`Row ${processedRows}: Invalid date format '${Date}'. Skipping.`);
                return;
            }

            transactionsToImport.push({
                accountName: AccountName,
                categoryName: CategoryName,
                transactionType: TransactionType,
                amount: parsedAmount,
                description: Description || null,
                transactionDate: parsedDate.toISOString().split('T')[0], // YYYY-MM-DD
                isReconciled: IsReconciled ? (IsReconciled.toLowerCase() === 'true' || IsReconciled === '1') : false
            });
        })
        .on('end', async () => {
            if (transactionsToImport.length === 0) {
                return res.status(400).json({ message: 'No valid transactions found in CSV to import.', errors });
            }

            const client = await pool.connect();
            let importedCount = 0;
            try {
                await client.query('BEGIN');

                for (const transaction of transactionsToImport) {
                    try {
                        // Get account_id
                        const accountResult = await client.query(
                            'SELECT id FROM accounts WHERE user_id = $1 AND name = $2',
                            [userId, transaction.accountName]
                        );
                        if (accountResult.rows.length === 0) {
                            errors.push(`Failed to import transaction for account '${transaction.accountName}': Account not found or not authorized.`);
                            continue;
                        }
                        const accountId = accountResult.rows[0].id;

                        // Get category_id and transaction_type_id
                        const categoryResult = await client.query(
                            `SELECT c.id, tt.type_name AS transaction_type_name, tt.id AS transaction_type_id
                            FROM categories c
                            JOIN transaction_types tt ON c.transaction_type_id = tt.id
                            WHERE (c.user_id = $1 OR c.is_system_defined = TRUE) AND c.name = $2`,
                            [userId, transaction.categoryName]
                        );
                        if (categoryResult.rows.length === 0) {
                            errors.push(`Failed to import transaction for category '${transaction.categoryName}': Category not found or not authorized.`);
                            continue;
                        }
                        const categoryId = categoryResult.rows[0].id;
                        const transactionTypeId = categoryResult.rows[0].transaction_type_id;
                        const transactionTypeName = categoryResult.rows[0].transaction_type_name;

                        // Validate if the provided TransactionType matches the category's type
                        if (transaction.transactionType !== transactionTypeName) {
                            errors.push(`Failed to import transaction for category '${transaction.categoryName}': Provided transaction type '${transaction.transactionType}' does not match category's type '${transactionTypeName}'.`);
                            continue;
                        }

                        const insertResult = await client.query(
                            `INSERT INTO transactions (user_id, account_id, category_id, transaction_type_id, amount, description, transaction_date, is_reconciled)
                            VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
                            [userId, accountId, categoryId, transactionTypeId, transaction.amount, transaction.description, transaction.transactionDate, transaction.isReconciled]
                        );

                        // Update account balance
                        await updateAccountBalance(client, accountId, transaction.amount, transactionTypeName);
                        importedCount++;

                    } catch (innerError) {
                        errors.push(`Error processing transaction for account '${transaction.accountName}', category '${transaction.categoryName}': ${innerError.message}`);
                    }
                }

                await client.query('COMMIT');
                res.status(200).json({
                    message: `Successfully imported ${importedCount} transactions.`,
                    importedCount,
                    totalProcessed: processedRows,
                    errors: errors.length > 0 ? errors : undefined
                });

            } catch (error) {
                await client.query('ROLLBACK');
                console.error('Error during CSV import transaction:', error);
                res.status(500).json({ message: 'Server error during import.', errors: errors.concat(error.message) });
            } finally {
                client.release();
            }
        })
        .on('error', (error) => {
            console.error('Error parsing CSV:', error);
            res.status(400).json({ message: 'Error parsing CSV data.', error: error.message });
        });
};


module.exports = {
    getTransactions,
    getTransactionById,
    createTransaction,
    updateTransaction,
    deleteTransaction,
    importTransactionsCSV,
};
