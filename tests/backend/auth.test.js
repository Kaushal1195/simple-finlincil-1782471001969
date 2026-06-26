// Jest test suite for Secure User Access backend API
const request = require('supertest');
const app = require('../../src/app'); // Assuming your Express app is exported from src/app.js
const db = require('../../src/models'); // Assuming your database models are here
const { generateMfaSecret } = require('../../src/utils/mfa'); // Assuming MFA utility

describe('Auth API - Secure User Access', () => {
  let server;

  beforeAll(async () => {
    // Ensure database is clean before tests
    await db.sequelize.sync({ force: true });
    server = app.listen(4000); // Start the server on a specific port for testing
  });

  afterAll(async () => {
    await db.sequelize.close();
    await server.close();
  });

  describe('User Registration', () => {
    it('should register a new user with valid credentials and prompt for MFA setup', async () => {
      const newUser = {
        email: 'newuser@example.com',
        password: 'Password123!',
      };

      const res = await request(app)
        .post('/api/auth/register')
        .send(newUser);

      expect(res.statusCode).toEqual(201);
      expect(res.body).toHaveProperty('message', 'User registered successfully. Please set up MFA.');
      expect(res.body).toHaveProperty('userId');
      expect(res.body).toHaveProperty('mfaSetupRequired', true);
      expect(res.body).toHaveProperty('mfaSecret'); // Should return a secret for setup

      // Verify user exists in DB and MFA is pending
      const userInDb = await db.User.findOne({ where: { email: newUser.email } });
      expect(userInDb).not.toBeNull();
      expect(userInDb.isMfaEnabled).toBe(false);
      expect(userInDb.mfaSecret).not.toBeNull(); // Secret should be stored for verification
    });

    it('should not register a user with an invalid email format', async () => {
      const newUser = {
        email: 'invalid-email',
        password: 'Password123!',
      };

      const res = await request(app)
        .post('/api/auth/register')
        .send(newUser);

      expect(res.statusCode).toEqual(400);
      expect(res.body).toHaveProperty('message', 'Invalid email format');
    });

    it('should not register a user with a weak password', async () => {
      const newUser = {
        email: 'weakpass@example.com',
        password: '123',
      };

      const res = await request(app)
        .post('/api/auth/register')
        .send(newUser);

      expect(res.statusCode).toEqual(400);
      expect(res.body).toHaveProperty('message', 'Password does not meet complexity requirements');
    });

    it('should not register a user with an already existing email', async () => {
      const existingUser = {
        email: 'existing@example.com',
        password: 'Password123!',
      };
      await request(app).post('/api/auth/register').send(existingUser); // Register once

      const res = await request(app)
        .post('/api/auth/register')
        .send(existingUser); // Try to register again

      expect(res.statusCode).toEqual(409);
      expect(res.body).toHaveProperty('message', 'User with this email already exists');
    });
  });

  describe('User Login and MFA', () => {
    let registeredUser;
    let mfaSecret;
    let mfaToken;

    beforeEach(async () => {
      // Register a user for login tests
      const userDetails = {
        email: 'loginuser@example.com',
        password: 'LoginPassword123!',
      };
      await db.User.destroy({ where: { email: userDetails.email } }); // Clean up previous user
      const registerRes = await request(app).post('/api/auth/register').send(userDetails);
      registeredUser = registerRes.body;

      // Simulate MFA setup completion for this user
      mfaSecret = generateMfaSecret(); // Generate a secret
      await db.User.update(
        { mfaSecret: mfaSecret, isMfaEnabled: true },
        { where: { id: registeredUser.userId } }
      );
      // For testing, we'll generate a valid MFA token
      const speakeasy = require('speakeasy');
      mfaToken = speakeasy.totp({
        secret: mfaSecret,
        encoding: 'base32',
      });
    });

    it('should allow an existing user to log in and complete MFA', async () => {
      const loginCredentials = {
        email: 'loginuser@example.com',
        password: 'LoginPassword123!',
      };

      // Step 1: Login (without MFA initially)
      const loginRes = await request(app)
        .post('/api/auth/login')
        .send(loginCredentials);

      expect(loginRes.statusCode).toEqual(200);
      expect(loginRes.body).toHaveProperty('message', 'MFA required');
      expect(loginRes.body).toHaveProperty('mfaRequired', true);
      expect(loginRes.body).toHaveProperty('tempToken'); // A temporary token for MFA verification

      const tempToken = loginRes.body.tempToken;

      // Step 2: Verify MFA
      const mfaVerifyRes = await request(app)
        .post('/api/auth/verify-mfa')
        .set('Authorization', `Bearer ${tempToken}`)
        .send({ token: mfaToken });

      expect(mfaVerifyRes.statusCode).toEqual(200);
      expect(mfaVerifyRes.body).toHaveProperty('message', 'MFA verified. Login successful.');
      expect(mfaVerifyRes.body).toHaveProperty('accessToken'); // The final access token
      expect(mfaVerifyRes.body.accessToken).not.toBeNull();
    });

    it('should not allow login with incorrect password', async () => {
      const loginCredentials = {
        email: 'loginuser@example.com',
        password: 'WrongPassword!',
      };

      const res = await request(app)
        .post('/api/auth/login')
        .send(loginCredentials);

      expect(res.statusCode).toEqual(401);
      expect(res.body).toHaveProperty('message', 'Invalid credentials');
    });

    it('should not allow MFA verification with an invalid token', async () => {
      const loginCredentials = {
        email: 'loginuser@example.com',
        password: 'LoginPassword123!',
      };

      const loginRes = await request(app)
        .post('/api/auth/login')
        .send(loginCredentials);

      const tempToken = loginRes.body.tempToken;

      const mfaVerifyRes = await request(app)
        .post('/api/auth/verify-mfa')
        .set('Authorization', `Bearer ${tempToken}`)
        .send({ token: '123456' }); // Invalid MFA token

      expect(mfaVerifyRes.statusCode).toEqual(401);
      expect(mfaVerifyRes.body).toHaveProperty('message', 'Invalid MFA token');
    });

    it('should handle password recovery request', async () => {
      const userEmail = 'loginuser@example.com';

      const res = await request(app)
        .post('/api/auth/forgot-password')
        .send({ email: userEmail });

      expect(res.statusCode).toEqual(200);
      expect(res.body).toHaveProperty('message', 'Password reset link sent to your email.');
      // In a real scenario, you'd check if an email was sent or a token was generated in the DB
      const userInDb = await db.User.findOne({ where: { email: userEmail } });
      expect(userInDb).toHaveProperty('resetPasswordToken');
      expect(userInDb.resetPasswordToken).not.toBeNull();
      expect(userInDb).toHaveProperty('resetPasswordExpires');
      expect(userInDb.resetPasswordExpires).not.toBeNull();
    });
  });
});
