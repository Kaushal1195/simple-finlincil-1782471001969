// Jest test suite for Data Import/Export backend API
const request = require('supertest');
const app = require('../../src/app');
const db = require('../../src/models');
const jwt = require('jsonwebtoken');
const csv = require('csv-parse/sync'); // For parsing CSV content

describe('Data I/O API - Export', () => {
  let server;
  let userToken;
  let userId;
  let checkingAccount;
  let incomeCategory;
  let expenseCategory;

  beforeAll(async () => {
    await db.sequelize.sync({ force: true });
    server = app.listen(4006);

    const user = await db.User.create({
      email: 'exportuser@example.com',
      password: 'ExportPassword123!',
      isMfaEnabled: false,
    });
    userId = user.id;
    userToken = jwt.sign({ userId: user.id, email: user.email }, process.env.JWT_SECRET || 'supersecretjwtkey', { expiresIn: '1h' });

    checkingAccount = await db.Account.create({
      userId: userId,
      name: 'Export Checking',
      type: 'Checking',
      balance: 1000.00,
    });

    incomeCategory = await db.Category.create({
      userId: userId,
      name: 'Freelance Income',
      type: 'Income',
    });
    expenseCategory = await db.Category.create({
      userId: userId,
      name: 'Software Subscriptions',
      type: 'Expense',
    });

    // Add some transactions for export
    const today = new Date();
    const threeMonthsAgo = new Date(today.getFullYear(), today.getMonth() - 3, 1);
    const sixMonthsAgo = new Date(today.getFullYear(), today.getMonth() - 6, 1);

    await db.Transaction.bulkCreate([
      { userId, accountId: checkingAccount.id, categoryId: incomeCategory.id, amount: 500.00, type: 'Income', description: 'Client A Payment', date: today },
      { userId, accountId: checkingAccount.id, categoryId: expenseCategory.id, amount: 25.00, type: 'Expense', description: 'Adobe Creative Cloud', date: today },
      { userId, accountId: checkingAccount.id, categoryId: incomeCategory.id, amount: 300.00, type: 'Income', description: 'Client B Payment', date: threeMonthsAgo },
      { userId, accountId: checkingAccount.id, categoryId: expenseCategory.id, amount: 15.00, type: 'Expense', description: 'Zoom Subscription', date: threeMonthsAgo },
      { userId, accountId: checkingAccount.id, categoryId: expenseCategory.id, amount: 10.00, type: 'Expense', description: 'Old Expense', date: sixMonthsAgo }, // Outside last quarter
    ]);
  });

  afterAll(async () => {
    await db.sequelize.close();
    await server.close();
  });

  describe('Transaction Data Export', () => {
    it('should generate and make available a CSV file containing specified transaction data for the last quarter', async () => {
      const endDate = new Date();
      const startDate = new Date(endDate.getFullYear(), endDate.getMonth() - 3, endDate.getDate()); // Last 3 months

      const res = await request(app)
        .get(`/api/data/export-transactions?startDate=${startDate.toISOString()}&endDate=${endDate.toISOString()}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.statusCode).toEqual(200);
      expect(res.headers['content-type']).toEqual('text/csv');
      expect(res.headers['content-disposition']).toContain('attachment; filename="transactions_');
      expect(res.text).not.toBeNull();

      // Parse the CSV content and verify
      const records = csv.parse(res.text, {
        columns: true,
        skip_empty_lines: true,
      });

      expect(records.length).toEqual(4); // 2 from today, 2 from three months ago

      // Verify headers
      const expectedHeaders = ['Date', 'Description', 'Amount', 'Type', 'Category', 'Account'];
      expect(Object.keys(records[0])).toEqual(expect.arrayContaining(expectedHeaders));

      // Verify content of a specific transaction
      const adobeTransaction = records.find(r => r.Description === 'Adobe Creative Cloud');
      expect(adobeTransaction).not.toBeNull();
      expect(parseFloat(adobeTransaction.Amount)).toBeCloseTo(25.00);
      expect(adobeTransaction.Type).toEqual('Expense');
      expect(adobeTransaction.Category).toEqual(expenseCategory.name);
      expect(adobeTransaction.Account).toEqual(checkingAccount.name);

      // Verify that the transaction from six months ago is NOT included
      const oldTransaction = records.find(r => r.Description === 'Old Expense');
      expect(oldTransaction).toBeUndefined();
    });

    it('should return an empty CSV if no transactions match the criteria', async () => {
      const futureDate = new Date(new Date().getFullYear() + 1, 1, 1);
      const futureStartDate = new Date(futureDate.getFullYear(), futureDate.getMonth() - 1, 1);

      const res = await request(app)
        .get(`/api/data/export-transactions?startDate=${futureStartDate.toISOString()}&endDate=${futureDate.toISOString()}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.statusCode).toEqual(200);
      expect(res.headers['content-type']).toEqual('text/csv');
      expect(res.text).toContain('Date,Description,Amount,Type,Category,Account'); // Only headers
      const records = csv.parse(res.text, {
        columns: true,
        skip_empty_lines: true,
      });
      expect(records.length).toEqual(0);
    });

    it('should handle invalid date parameters gracefully', async () => {
      const res = await request(app)
        .get('/api/data/export-transactions?startDate=invalid-date&endDate=2023-12-31')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.statusCode).toEqual(400);
      expect(res.body).toHaveProperty('message', 'Invalid date parameters provided.');
    });
  });
});
