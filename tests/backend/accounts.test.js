// Jest test suite for Financial Account Management backend API
const request = require('supertest');
const app = require('../../src/app');
const db = require('../../src/models');
const jwt = require('jsonwebtoken');

describe('Accounts API - Financial Account Management', () => {
  let server;
  let userToken;
  let userId;

  beforeAll(async () => {
    await db.sequelize.sync({ force: true });
    server = app.listen(4001); // Use a different port for this suite

    // Register and log in a user to get a token
    const user = await db.User.create({
      email: 'accountuser@example.com',
      password: 'AccountPassword123!',
      isMfaEnabled: false, // For simplicity in tests, assume MFA is not strictly enforced for token generation here
    });
    userId = user.id;
    userToken = jwt.sign({ userId: user.id, email: user.email }, process.env.JWT_SECRET || 'supersecretjwtkey', { expiresIn: '1h' });
  });

  afterAll(async () => {
    await db.sequelize.close();
    await server.close();
  });

  describe('Add Financial Account', () => {
    it('should allow a logged-in user to add a new checking account with a starting balance', async () => {
      const newAccount = {
        name: 'My Checking Account',
        type: 'Checking',
        initialBalance: 1500.75,
      };

      const res = await request(app)
        .post('/api/accounts')
        .set('Authorization', `Bearer ${userToken}`)
        .send(newAccount);

      expect(res.statusCode).toEqual(201);
      expect(res.body).toHaveProperty('id');
      expect(res.body.name).toEqual(newAccount.name);
      expect(res.body.type).toEqual(newAccount.type);
      expect(parseFloat(res.body.balance)).toBeCloseTo(newAccount.initialBalance);
      expect(res.body.userId).toEqual(userId);

      // Verify account exists in DB
      const accountInDb = await db.Account.findByPk(res.body.id);
      expect(accountInDb).not.toBeNull();
      expect(accountInDb.name).toEqual(newAccount.name);
      expect(parseFloat(accountInDb.balance)).toBeCloseTo(newAccount.initialBalance);
    });

    it('should not allow adding an account with a negative initial balance (edge case)', async () => {
      const newAccount = {
        name: 'Invalid Account',
        type: 'Savings',
        initialBalance: -100.00,
      };

      const res = await request(app)
        .post('/api/accounts')
        .set('Authorization', `Bearer ${userToken}`)
        .send(newAccount);

      expect(res.statusCode).toEqual(400);
      expect(res.body).toHaveProperty('message', 'Initial balance cannot be negative.');
    });

    it('should not allow adding an account with invalid type', async () => {
      const newAccount = {
        name: 'Invalid Type Account',
        type: 'Crypto', // Assuming 'Crypto' is not a valid type
        initialBalance: 500.00,
      };

      const res = await request(app)
        .post('/api/accounts')
        .set('Authorization', `Bearer ${userToken}`)
        .send(newAccount);

      expect(res.statusCode).toEqual(400);
      expect(res.body).toHaveProperty('message', 'Invalid account type.');
    });
  });

  describe('View Financial Accounts', () => {
    let account1, account2;

    beforeEach(async () => {
      // Create some accounts for the user
      account1 = await db.Account.create({
        userId: userId,
        name: 'Savings Account',
        type: 'Savings',
        balance: 5000.00,
      });
      account2 = await db.Account.create({
        userId: userId,
        name: 'Credit Card',
        type: 'Credit Card',
        balance: -250.00, // Credit card balance is negative for amount owed
      });
    });

    it('should display all accounts for the logged-in user with their current balances', async () => {
      const res = await request(app)
        .get('/api/accounts')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.statusCode).toEqual(200);
      expect(res.body).toBeInstanceOf(Array);
      expect(res.body.length).toBeGreaterThanOrEqual(2); // Including the one from 'Add' test

      const savingsAccount = res.body.find(acc => acc.id === account1.id);
      expect(savingsAccount).not.toBeNull();
      expect(savingsAccount.name).toEqual(account1.name);
      expect(parseFloat(savingsAccount.balance)).toBeCloseTo(account1.balance);

      const creditCardAccount = res.body.find(acc => acc.id === account2.id);
      expect(creditCardAccount).not.toBeNull();
      expect(creditCardAccount.name).toEqual(account2.name);
      expect(parseFloat(creditCardAccount.balance)).toBeCloseTo(account2.balance);
    });

    it('should return an empty array if the user has no accounts', async () => {
      // Create a new user with no accounts
      const newUser = await db.User.create({
        email: 'noaccounts@example.com',
        password: 'NoAccounts123!',
      });
      const newUserToken = jwt.sign({ userId: newUser.id, email: newUser.email }, process.env.JWT_SECRET || 'supersecretjwtkey', { expiresIn: '1h' });

      const res = await request(app)
        .get('/api/accounts')
        .set('Authorization', `Bearer ${newUserToken}`);

      expect(res.statusCode).toEqual(200);
      expect(res.body).toBeInstanceOf(Array);
      expect(res.body).toHaveLength(0);
    });
  });

  describe('Edit Financial Account', () => {
    let accountToEdit;

    beforeEach(async () => {
      accountToEdit = await db.Account.create({
        userId: userId,
        name: 'Old Account Name',
        type: 'Checking',
        balance: 1000.00,
      });
    });

    it('should allow a logged-in user to edit an existing account', async () => {
      const updatedAccount = {
        name: 'New Checking Account Name',
        type: 'Savings', // Changing type might be restricted in a real app, but for this test, assume it's allowed
      };

      const res = await request(app)
        .put(`/api/accounts/${accountToEdit.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(updatedAccount);

      expect(res.statusCode).toEqual(200);
      expect(res.body).toHaveProperty('message', 'Account updated successfully');

      // Verify account in DB
      const accountInDb = await db.Account.findByPk(accountToEdit.id);
      expect(accountInDb).not.toBeNull();
      expect(accountInDb.name).toEqual(updatedAccount.name);
      expect(accountInDb.type).toEqual(updatedAccount.type);
      expect(parseFloat(accountInDb.balance)).toBeCloseTo(accountToEdit.balance); // Balance should not change via edit endpoint
    });

    it('should not allow editing an account that does not belong to the user', async () => {
      // Create another user and their account
      const otherUser = await db.User.create({
        email: 'otheruser@example.com',
        password: 'OtherUser123!',
      });
      const otherUserAccount = await db.Account.create({
        userId: otherUser.id,
        name: 'Other User Account',
        type: 'Checking',
        balance: 500.00,
      });

      const updatedAccount = { name: 'Attempted Hack' };

      const res = await request(app)
        .put(`/api/accounts/${otherUserAccount.id}`)
        .set('Authorization', `Bearer ${userToken}`) // Using current user's token
        .send(updatedAccount);

      expect(res.statusCode).toEqual(403);
      expect(res.body).toHaveProperty('message', 'Forbidden: Account does not belong to user or not found.');
    });
  });
});
