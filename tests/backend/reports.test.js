// Jest test suite for Financial Reporting & Insights backend API
const request = require('supertest');
const app = require('../../src/app');
const db = require('../../src/models');
const jwt = require('jsonwebtoken');

describe('Reports API - Financial Reporting & Insights', () => {
  let server;
  let userToken;
  let userId;
  let checkingAccount;
  let incomeCategory;
  let expenseCategory1;
  let expenseCategory2;

  beforeAll(async () => {
    await db.sequelize.sync({ force: true });
    server = app.listen(4004);

    const user = await db.User.create({
      email: 'reportuser@example.com',
      password: 'ReportPassword123!',
      isMfaEnabled: false,
    });
    userId = user.id;
    userToken = jwt.sign({ userId: user.id, email: user.email }, process.env.JWT_SECRET || 'supersecretjwtkey', { expiresIn: '1h' });

    checkingAccount = await db.Account.create({
      userId: userId,
      name: 'Report Checking',
      type: 'Checking',
      balance: 0.00, // Start at 0 for easier calculation
    });

    incomeCategory = await db.Category.create({
      userId: userId,
      name: 'Salary',
      type: 'Income',
    });
    expenseCategory1 = await db.Category.create({
      userId: userId,
      name: 'Groceries',
      type: 'Expense',
    });
    expenseCategory2 = await db.Category.create({
      userId: userId,
      name: 'Utilities',
      type: 'Expense',
    });

    // Add some transactions for reporting
    const today = new Date();
    const lastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 15);

    await db.Transaction.bulkCreate([
      // Current period transactions
      { userId, accountId: checkingAccount.id, categoryId: incomeCategory.id, amount: 2500.00, type: 'Income', description: 'Monthly Salary', date: today },
      { userId, accountId: checkingAccount.id, categoryId: expenseCategory1.id, amount: 150.00, type: 'Expense', description: 'Weekly Groceries', date: today },
      { userId, accountId: checkingAccount.id, categoryId: expenseCategory2.id, amount: 80.00, type: 'Expense', description: 'Electricity Bill', date: today },
      { userId, accountId: checkingAccount.id, categoryId: expenseCategory1.id, amount: 75.00, type: 'Expense', description: 'More Groceries', date: today },
      // Last period transactions (should not affect current period summary)
      { userId, accountId: checkingAccount.id, categoryId: incomeCategory.id, amount: 2000.00, type: 'Income', description: 'Old Salary', date: lastMonth },
      { userId, accountId: checkingAccount.id, categoryId: expenseCategory1.id, amount: 100.00, type: 'Expense', description: 'Old Groceries', date: lastMonth },
    ]);
  });

  afterAll(async () => {
    await db.sequelize.close();
    await server.close();
  });

  describe('Dashboard Summary', () => {
    it('should display a summary of total income, total expenses, and net balance for the current period', async () => {
      const res = await request(app)
        .get('/api/reports/dashboard-summary') // Assuming an endpoint for dashboard summary
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.statusCode).toEqual(200);
      expect(res.body).toHaveProperty('totalIncome');
      expect(res.body).toHaveProperty('totalExpenses');
      expect(res.body).toHaveProperty('netBalance');

      // Calculate expected values for current period
      const expectedIncome = 2500.00;
      const expectedExpenses = 150.00 + 80.00 + 75.00;
      const expectedNetBalance = expectedIncome - expectedExpenses;

      expect(parseFloat(res.body.totalIncome)).toBeCloseTo(expectedIncome);
      expect(parseFloat(res.body.totalExpenses)).toBeCloseTo(expectedExpenses);
      expect(parseFloat(res.body.netBalance)).toBeCloseTo(expectedNetBalance);
    });

    it('should return zero for all values if no transactions exist for the current period', async () => {
      // Create a new user with no transactions
      const newUser = await db.User.create({
        email: 'notransactions@example.com',
        password: 'NoTransactions123!',
      });
      const newUserToken = jwt.sign({ userId: newUser.id, email: newUser.email }, process.env.JWT_SECRET || 'supersecretjwtkey', { expiresIn: '1h' });

      const res = await request(app)
        .get('/api/reports/dashboard-summary')
        .set('Authorization', `Bearer ${newUserToken}`);

      expect(res.statusCode).toEqual(200);
      expect(parseFloat(res.body.totalIncome)).toBeCloseTo(0);
      expect(parseFloat(res.body.totalExpenses)).toBeCloseTo(0);
      expect(parseFloat(res.body.netBalance)).toBeCloseTo(0);
    });
  });

  describe('Spending Trends by Category Report', () => {
    it('should generate a report on spending trends by category over time', async () => {
      const res = await request(app)
        .get('/api/reports/spending-trends?period=monthly&startDate=2023-01-01&endDate=2023-12-31') // Example query params
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.statusCode).toEqual(200);
      expect(res.body).toBeInstanceOf(Array);
      expect(res.body.length).toBeGreaterThan(0);

      // Expect data grouped by category and period
      const groceriesTrend = res.body.find(item => item.category === expenseCategory1.name);
      expect(groceriesTrend).not.toBeNull();
      expect(groceriesTrend).toHaveProperty('totalSpent');
      expect(groceriesTrend).toHaveProperty('period'); // e.g., "2023-10"

      // Verify total spent for groceries in the current month
      const currentMonthGroceries = groceriesTrend.data.find(d => new Date(d.period).getMonth() === new Date().getMonth());
      expect(parseFloat(currentMonthGroceries.amount)).toBeCloseTo(150.00 + 75.00);
    });

    it('should handle different time periods for spending trends', async () => {
      const res = await request(app)
        .get('/api/reports/spending-trends?period=yearly&startDate=2023-01-01&endDate=2023-12-31')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.statusCode).toEqual(200);
      expect(res.body).toBeInstanceOf(Array);
      expect(res.body.length).toBeGreaterThan(0);

      const utilitiesTrend = res.body.find(item => item.category === expenseCategory2.name);
      expect(utilitiesTrend).not.toBeNull();
      expect(utilitiesTrend.data[0]).toHaveProperty('period', new Date().getFullYear().toString());
      expect(parseFloat(utilitiesTrend.data[0].amount)).toBeCloseTo(80.00);
    });
  });

  describe('Budget Adherence Report', () => {
    let budget;

    beforeEach(async () => {
      // Create a budget for testing adherence
      await db.Budget.destroy({ where: { userId: userId } });
      budget = await db.Budget.create({
        userId: userId,
        categoryId: expenseCategory1.id, // Groceries
        amount: 200.00,
        period: 'Monthly',
        startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
      });
    });

    it('should generate a report on budget adherence, showing spending vs. budget', async () => {
      const res = await request(app)
        .get('/api/reports/budget-adherence')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.statusCode).toEqual(200);
      expect(res.body).toBeInstanceOf(Array);
      expect(res.body.length).toBeGreaterThan(0);

      const groceriesBudgetReport = res.body.find(item => item.categoryId === budget.categoryId);
      expect(groceriesBudgetReport).not.toBeNull();
      expect(groceriesBudgetReport).toHaveProperty('categoryName', expenseCategory1.name);
      expect(parseFloat(groceriesBudgetReport.budgetAmount)).toBeCloseTo(budget.amount);
      expect(parseFloat(groceriesBudgetReport.actualSpending)).toBeCloseTo(150.00 + 75.00); // Groceries spending
      expect(parseFloat(groceriesBudgetReport.remaining)).toBeCloseTo(budget.amount - (150.00 + 75.00));
      expect(groceriesBudgetReport).toHaveProperty('status', 'Over Budget'); // 225 > 200
    });

    it('should show "Under Budget" status when spending is below the limit', async () => {
      // Update budget to be higher than current spending
      await budget.update({ amount: 300.00 });

      const res = await request(app)
        .get('/api/reports/budget-adherence')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.statusCode).toEqual(200);
      const groceriesBudgetReport = res.body.find(item => item.categoryId === budget.categoryId);
      expect(groceriesBudgetReport).not.toBeNull();
      expect(parseFloat(groceriesBudgetReport.budgetAmount)).toBeCloseTo(300.00);
      expect(parseFloat(groceriesBudgetReport.actualSpending)).toBeCloseTo(150.00 + 75.00);
      expect(groceriesBudgetReport).toHaveProperty('status', 'Under Budget');
    });
  });
});
