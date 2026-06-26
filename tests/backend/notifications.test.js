// Jest test suite for Notifications & Reminders backend API
const request = require('supertest');
const app = require('../../src/app');
const db = require('../../src/models');
const jwt = require('jsonwebtoken');

describe('Notifications API - Reminders', () => {
  let server;
  let userToken;
  let userId;
  let checkingAccount;

  beforeAll(async () => {
    await db.sequelize.sync({ force: true });
    server = app.listen(4005);

    const user = await db.User.create({
      email: 'notificationuser@example.com',
      password: 'NotificationPassword123!',
      isMfaEnabled: false,
    });
    userId = user.id;
    userToken = jwt.sign({ userId: user.id, email: user.email }, process.env.JWT_SECRET || 'supersecretjwtkey', { expiresIn: '1h' });

    checkingAccount = await db.Account.create({
      userId: userId,
      name: 'Notification Checking',
      type: 'Checking',
      balance: 1000.00,
    });
  });

  afterAll(async () => {
    await db.sequelize.close();
    await server.close();
  });

  describe('Configurable Alerts for Upcoming Bills', () => {
    it('should allow a user to configure a reminder for an upcoming bill', async () => {
      const billReminder = {
        name: 'Rent Payment',
        amount: 1200.00,
        dueDate: '2023-12-15', // Example date
        frequency: 'Monthly',
        notificationDaysBefore: 2,
        accountId: checkingAccount.id,
      };

      const res = await request(app)
        .post('/api/reminders')
        .set('Authorization', `Bearer ${userToken}`)
        .send(billReminder);

      expect(res.statusCode).toEqual(201);
      expect(res.body).toHaveProperty('id');
      expect(res.body.name).toEqual(billReminder.name);
      expect(parseFloat(res.body.amount)).toBeCloseTo(billReminder.amount);
      expect(new Date(res.body.dueDate).toISOString().split('T')[0]).toEqual(billReminder.dueDate);
      expect(res.body.notificationDaysBefore).toEqual(billReminder.notificationDaysBefore);
      expect(res.body.userId).toEqual(userId);

      // Verify reminder exists in DB
      const reminderInDb = await db.Reminder.findByPk(res.body.id);
      expect(reminderInDb).not.toBeNull();
      expect(reminderInDb.name).toEqual(billReminder.name);
    });

    it('should not allow creating a reminder with a past due date', async () => {
      const pastReminder = {
        name: 'Old Bill',
        amount: 50.00,
        dueDate: '2023-01-01', // Past date
        frequency: 'Once',
        notificationDaysBefore: 1,
        accountId: checkingAccount.id,
      };

      const res = await request(app)
        .post('/api/reminders')
        .set('Authorization', `Bearer ${userToken}`)
        .send(pastReminder);

      expect(res.statusCode).toEqual(400);
      expect(res.body).toHaveProperty('message', 'Due date cannot be in the past.');
    });

    it('should not allow creating a reminder for an account that does not belong to the user', async () => {
      const otherUser = await db.User.create({ email: 'otheruser_rem@example.com', password: 'Password123!' });
      const otherAccount = await db.Account.create({ userId: otherUser.id, name: 'Other Rem Account', type: 'Checking', balance: 100 });

      const reminder = {
        name: 'Other User Bill',
        amount: 100.00,
        dueDate: '2024-01-01',
        frequency: 'Once',
        notificationDaysBefore: 1,
        accountId: otherAccount.id,
      };

      const res = await request(app)
        .post('/api/reminders')
        .set('Authorization', `Bearer ${userToken}`)
        .send(reminder);

      expect(res.statusCode).toEqual(403);
      expect(res.body).toHaveProperty('message', 'Forbidden: Account does not belong to user or not found.');
    });
  });

  // Note: Testing the actual "sending" of notifications (e.g., email, push)
  // or the scheduled job that triggers them is typically done in integration/system tests,
  // not unit tests for the API endpoint. This test focuses on the API for *configuring* them.
  // A separate test for the notification service would mock external dependencies (email client, etc.).

  describe('Notifications for Budget Overages', () => {
    let budget;
    let diningOutCategory;

    beforeAll(async () => {
      diningOutCategory = await db.Category.create({
        userId: userId,
        name: 'Dining Out (Budget)',
        type: 'Expense',
      });

      budget = await db.Budget.create({
        userId: userId,
        categoryId: diningOutCategory.id,
        amount: 100.00,
        period: 'Monthly',
        startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
      });
    });

    it('should have a mechanism to track budget overages for notifications', async () => {
      // This test checks the *logic* that determines if a budget is over,
      // which would then be used by a notification service.
      // We simulate transactions and check the budget status.

      // Add transactions to exceed budget
      await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          accountId: checkingAccount.id,
          categoryId: diningOutCategory.id,
          amount: 60.00,
          type: 'Expense',
          description: 'First meal',
          date: new Date().toISOString(),
        });

      await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          accountId: checkingAccount.id,
          categoryId: diningOutCategory.id,
          amount: 50.00,
          type: 'Expense',
          description: 'Second meal (over budget)',
          date: new Date().toISOString(),
        });

      // Assuming an endpoint to check budget status, similar to reports
      const res = await request(app)
        .get(`/api/budgets/${budget.id}/status`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.statusCode).toEqual(200);
      expect(res.body).toHaveProperty('isOverBudget', true);
      expect(parseFloat(res.body.currentSpending)).toBeCloseTo(110.00);
      expect(parseFloat(res.body.remaining)).toBeCloseTo(-10.00);

      // A real notification system would then query this status or react to transaction events.
      // This test confirms the underlying data logic for overage detection.
    });
  });
});
