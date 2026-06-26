// Jest test suite for Budget Creation & Monitoring backend API
const request = require('supertest');
const app = require('../../src/app');
const db = require('../../src/models');
const jwt = require('jsonwebtoken');

describe('Budgets API - Creation & Monitoring', () => {
  let server;
  let userToken;
  let userId;
  let diningOutCategory;
  let groceriesCategory;

  beforeAll(async () => {
    await db.sequelize.sync({ force: true });
    server = app.listen(4003);

    const user = await db.User.create({
      email: 'budgetuser@example.com',
      password: 'BudgetPassword123!',
      isMfaEnabled: false,
    });
    userId = user.id;
    userToken = jwt.sign({ userId: user.id, email: user.email }, process.env.JWT_SECRET || 'supersecretjwtkey', { expiresIn: '1h' });

    diningOutCategory = await db.Category.create({
      userId: userId,
      name: 'Dining Out',
      type: 'Expense',
    });

    groceriesCategory = await db.Category.create({
      userId: userId,
      name: 'Groceries',
      type: 'Expense',
    });
  });

  afterAll(async () => {
    await db.sequelize.close();
    await server.close();
  });

  describe('Budget Creation', () => {
    it('should allow a logged-in user to create a monthly budget for a specific category', async () => {
      const newBudget = {
        categoryId: diningOutCategory.id,
        amount: 300.00,
        period: 'Monthly',
        startDate: '2023-01-01',
      };

      const res = await request(app)
        .post('/api/budgets')
        .set('Authorization', `Bearer ${userToken}`)
        .send(newBudget);

      expect(res.statusCode).toEqual(201);
      expect(res.body).toHaveProperty('id');
      expect(parseFloat(res.body.amount)).toBeCloseTo(newBudget.amount);
      expect(res.body.period).toEqual(newBudget.period);
      expect(res.body.categoryId).toEqual(newBudget.categoryId);
      expect(res.body.userId).toEqual(userId);

      // Verify budget exists in DB
      const budgetInDb = await db.Budget.findByPk(res.body.id);
      expect(budgetInDb).not.toBeNull();
      expect(parseFloat(budgetInDb.amount)).toBeCloseTo(newBudget.amount);
    });

    it('should not allow creating a budget with a negative amount', async () => {
      const newBudget = {
        categoryId: groceriesCategory.id,
        amount: -50.00,
        period: 'Monthly',
        startDate: '2023-01-01',
      };

      const res = await request(app)
        .post('/api/budgets')
        .set('Authorization', `Bearer ${userToken}`)
        .send(newBudget);

      expect(res.statusCode).toEqual(400);
      expect(res.body).toHaveProperty('message', 'Budget amount must be positive.');
    });

    it('should not allow creating a budget for a category that does not belong to the user', async () => {
      const otherUser = await db.User.create({ email: 'otheruser_budget@example.com', password: 'Password123!' });
      const otherCategory = await db.Category.create({ userId: otherUser.id, name: 'Other Category', type: 'Expense' });

      const newBudget = {
        categoryId: otherCategory.id,
        amount: 100.00,
        period: 'Monthly',
        startDate: '2023-01-01',
      };

      const res = await request(app)
        .post('/api/budgets')
        .set('Authorization', `Bearer ${userToken}`)
        .send(newBudget);

      expect(res.statusCode).toEqual(403);
      expect(res.body).toHaveProperty('message', 'Forbidden: Category does not belong to user or not found.');
    });
  });

  describe('Budget Monitoring', () => {
    let budget;
    let checkingAccount;

    beforeEach(async () => {
      // Create a fresh budget and account for monitoring tests
      await db.Budget.destroy({ where: { userId: userId } });
      await db.Transaction.destroy({ where: { userId: userId } });
      await db.Account.destroy({ where: { userId: userId, name: 'Budget Checking' } });

      budget = await db.Budget.create({
        userId: userId,
        categoryId: diningOutCategory.id,
        amount: 300.00,
        period: 'Monthly',
        startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1), // Start of current month
      });

      checkingAccount = await db.Account.create({
        userId: userId,
        name: 'Budget Checking',
        type: 'Checking',
        balance: 2000.00,
      });
    });

    it('should track spending against budget limits and show current spending', async () => {
      // Add transactions that fall under the budget category
      await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          accountId: checkingAccount.id,
          categoryId: diningOutCategory.id,
          amount: 75.00,
          type: 'Expense',
          description: 'Dinner out',
          date: new Date().toISOString(),
        });

      await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          accountId: checkingAccount.id,
          categoryId: diningOutCategory.id,
          amount: 45.00,
          type: 'Expense',
          description: 'Lunch with friends',
          date: new Date().toISOString(),
        });

      const res = await request(app)
        .get(`/api/budgets/${budget.id}/status`) // Assuming an endpoint to get budget status
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.statusCode).toEqual(200);
      expect(res.body).toHaveProperty('id', budget.id);
      expect(res.body).toHaveProperty('categoryName', diningOutCategory.name);
      expect(parseFloat(res.body.budgetAmount)).toBeCloseTo(budget.amount);
      expect(parseFloat(res.body.currentSpending)).toBeCloseTo(75.00 + 45.00);
      expect(parseFloat(res.body.remaining)).toBeCloseTo(budget.amount - (75.00 + 45.00));
      expect(res.body).toHaveProperty('isOverBudget', false);
    });

    it('should indicate when a budget is over its limit (edge case)', async () => {
      // Add transactions that exceed the budget
      await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          accountId: checkingAccount.id,
          categoryId: diningOutCategory.id,
          amount: 200.00,
          type: 'Expense',
          description: 'Expensive dinner',
          date: new Date().toISOString(),
        });

      await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          accountId: checkingAccount.id,
          categoryId: diningOutCategory.id,
          amount: 150.00,
          type: 'Expense',
          description: 'Another expensive meal',
          date: new Date().toISOString(),
        });

      const res = await request(app)
        .get(`/api/budgets/${budget.id}/status`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.statusCode).toEqual(200);
      expect(parseFloat(res.body.currentSpending)).toBeCloseTo(200.00 + 150.00);
      expect(parseFloat(res.body.remaining)).toBeCloseTo(budget.amount - (200.00 + 150.00));
      expect(res.body).toHaveProperty('isOverBudget', true);
    });
  });
});
