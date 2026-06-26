// Jest test suite for Transaction Tracking & Categorization backend API
const request = require('supertest');
const app = require('../../src/app');
const db = require('../../src/models');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');

describe('Transactions API - Tracking & Categorization', () => {
  let server;
  let userToken;
  let userId;
  let checkingAccount;
  let savingsAccount;
  let groceriesCategory;
  let salaryCategory;

  beforeAll(async () => {
    await db.sequelize.sync({ force: true });
    server = app.listen(4002);

    const user = await db.User.create({
      email: 'transactionuser@example.com',
      password: 'TransactionPassword123!',
      isMfaEnabled: false,
    });
    userId = user.id;
    userToken = jwt.sign({ userId: user.id, email: user.email }, process.env.JWT_SECRET || 'supersecretjwtkey', { expiresIn: '1h' });

    checkingAccount = await db.Account.create({
      userId: userId,
      name: 'Main Checking',
      type: 'Checking',
      balance: 1000.00,
    });

    savingsAccount = await db.Account.create({
      userId: userId,
      name: 'Emergency Savings',
      type: 'Savings',
      balance: 5000.00,
    });

    groceriesCategory = await db.Category.create({
      userId: userId,
      name: 'Groceries',
      type: 'Expense',
    });

    salaryCategory = await db.Category.create({
      userId: userId,
      name: 'Salary',
      type: 'Income',
    });
  });

  afterAll(async () => {
    await db.sequelize.close();
    await server.close();
  });

  describe('Manual Transaction Entry', () => {
    it('should allow a logged-in user to manually enter an expense transaction', async () => {
      const initialBalance = checkingAccount.balance;
      const transaction = {
        accountId: checkingAccount.id,
        categoryId: groceriesCategory.id,
        amount: 50.00,
        type: 'Expense',
        description: 'Weekly grocery shopping',
        date: new Date().toISOString(),
      };

      const res = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${userToken}`)
        .send(transaction);

      expect(res.statusCode).toEqual(201);
      expect(res.body).toHaveProperty('id');
      expect(res.body.description).toEqual(transaction.description);
      expect(parseFloat(res.body.amount)).toBeCloseTo(transaction.amount);
      expect(res.body.type).toEqual(transaction.type);
      expect(res.body.accountId).toEqual(transaction.accountId);
      expect(res.body.categoryId).toEqual(transaction.categoryId);

      // Verify account balance is updated
      const updatedAccount = await db.Account.findByPk(checkingAccount.id);
      expect(parseFloat(updatedAccount.balance)).toBeCloseTo(initialBalance - transaction.amount);
      checkingAccount.balance = updatedAccount.balance; // Update local reference
    });

    it('should allow a logged-in user to manually enter an income transaction', async () => {
      const initialBalance = checkingAccount.balance;
      const transaction = {
        accountId: checkingAccount.id,
        categoryId: salaryCategory.id,
        amount: 2000.00,
        type: 'Income',
        description: 'Monthly Salary',
        date: new Date().toISOString(),
      };

      const res = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${userToken}`)
        .send(transaction);

      expect(res.statusCode).toEqual(201);
      expect(res.body.type).toEqual(transaction.type);
      expect(parseFloat(res.body.amount)).toBeCloseTo(transaction.amount);

      // Verify account balance is updated
      const updatedAccount = await db.Account.findByPk(checkingAccount.id);
      expect(parseFloat(updatedAccount.balance)).toBeCloseTo(initialBalance + transaction.amount);
      checkingAccount.balance = updatedAccount.balance; // Update local reference
    });

    it('should not allow entering a transaction with a negative amount (edge case)', async () => {
      const transaction = {
        accountId: checkingAccount.id,
        categoryId: groceriesCategory.id,
        amount: -10.00,
        type: 'Expense',
        description: 'Negative expense attempt',
        date: new Date().toISOString(),
      };

      const res = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${userToken}`)
        .send(transaction);

      expect(res.statusCode).toEqual(400);
      expect(res.body).toHaveProperty('message', 'Transaction amount must be positive.');
    });

    it('should not allow entering a transaction for an account that does not belong to the user', async () => {
      const otherUser = await db.User.create({ email: 'otheruser_trans@example.com', password: 'Password123!' });
      const otherAccount = await db.Account.create({ userId: otherUser.id, name: 'Other Account', type: 'Checking', balance: 100 });

      const transaction = {
        accountId: otherAccount.id,
        categoryId: groceriesCategory.id,
        amount: 10.00,
        type: 'Expense',
        description: 'Attempt to use other user account',
        date: new Date().toISOString(),
      };

      const res = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${userToken}`)
        .send(transaction);

      expect(res.statusCode).toEqual(403);
      expect(res.body).toHaveProperty('message', 'Forbidden: Account does not belong to user or not found.');
    });
  });

  describe('Transaction CSV Import', () => {
    const csvFilePath = path.join(__dirname, 'test_transactions.csv');

    beforeAll(() => {
      // Create a dummy CSV file for testing
      const csvContent = `Date,Description,Amount,Type,Category,Account
2023-01-01,Coffee Shop,5.50,Expense,Dining Out,Main Checking
2023-01-02,Freelance Payment,150.00,Income,Work,Main Checking
2023-01-03,Rent,1200.00,Expense,Housing,Main Checking`;
      fs.writeFileSync(csvFilePath, csvContent);
    });

    afterAll(() => {
      fs.unlinkSync(csvFilePath); // Clean up the dummy CSV file
    });

    it('should import transactions from a CSV file and update account balances', async () => {
      const initialCheckingBalance = checkingAccount.balance;
      const initialTransactionCount = await db.Transaction.count({ where: { userId: userId } });

      // Create categories if they don't exist for the user
      await db.Category.findOrCreate({ where: { userId: userId, name: 'Dining Out', type: 'Expense' } });
      await db.Category.findOrCreate({ where: { userId: userId, name: 'Work', type: 'Income' } });
      await db.Category.findOrCreate({ where: { userId: userId, name: 'Housing', type: 'Expense' } });

      const res = await request(app)
        .post('/api/transactions/import-csv')
        .set('Authorization', `Bearer ${userToken}`)
        .attach('file', csvFilePath);

      expect(res.statusCode).toEqual(200);
      expect(res.body).toHaveProperty('message', 'Transactions imported successfully.');
      expect(res.body).toHaveProperty('importedCount', 3);
      expect(res.body).toHaveProperty('failedCount', 0);

      // Verify transactions are in DB
      const newTransactionCount = await db.Transaction.count({ where: { userId: userId } });
      expect(newTransactionCount).toEqual(initialTransactionCount + 3);

      // Verify account balance is updated
      const updatedCheckingAccount = await db.Account.findByPk(checkingAccount.id);
      const expectedBalanceChange = -5.50 + 150.00 - 1200.00;
      expect(parseFloat(updatedCheckingAccount.balance)).toBeCloseTo(initialCheckingBalance + expectedBalanceChange);
      checkingAccount.balance = updatedCheckingAccount.balance; // Update local reference
    });

    it('should handle CSV file with incorrect headers (edge case)', async () => {
      const malformedCsvPath = path.join(__dirname, 'malformed_transactions.csv');
      const malformedCsvContent = `Date,Description,Amount,Type,INVALID_HEADER,Account
2023-01-01,Test,10.00,Expense,Misc,Main Checking`;
      fs.writeFileSync(malformedCsvPath, malformedCsvContent);

      const res = await request(app)
        .post('/api/transactions/import-csv')
        .set('Authorization', `Bearer ${userToken}`)
        .attach('file', malformedCsvPath);

      expect(res.statusCode).toEqual(400);
      expect(res.body).toHaveProperty('message', 'CSV file is missing required headers: Category');
      fs.unlinkSync(malformedCsvPath);
    });

    it('should handle CSV file with invalid data (e.g., non-numeric amount)', async () => {
      const invalidDataCsvPath = path.join(__dirname, 'invalid_data_transactions.csv');
      const invalidDataCsvContent = `Date,Description,Amount,Type,Category,Account
2023-01-01,Invalid Amount,ABC,Expense,Dining Out,Main Checking`;
      fs.writeFileSync(invalidDataCsvPath, invalidDataCsvContent);

      const res = await request(app)
        .post('/api/transactions/import-csv')
        .set('Authorization', `Bearer ${userToken}`)
        .attach('file', invalidDataCsvPath);

      expect(res.statusCode).toEqual(200); // Still 200 if some transactions might pass, but report failures
      expect(res.body).toHaveProperty('message', 'Transactions imported with some failures.');
      expect(res.body).toHaveProperty('importedCount', 0);
      expect(res.body).toHaveProperty('failedCount', 1);
      expect(res.body.failures[0]).toContain('Invalid amount');
      fs.unlinkSync(invalidDataCsvPath);
    });
  });
});
