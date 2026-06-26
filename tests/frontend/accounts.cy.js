// Cypress test suite for Financial Account Management frontend
describe('Accounts UI - Financial Account Management', () => {
  let userToken;
  let userId;

  beforeEach(() => {
    // Seed a user and log them in to get a token
    const email = `accountuser_${Date.now()}@example.com`;
    const password = 'AccountPassword123!';

    cy.request('POST', '/api/auth/register', { email, password }).then((registerRes) => {
      userId = registerRes.body.userId;
      // Simulate MFA verification and get final access token
      cy.request('POST', '/api/auth/login', { email, password }).then((loginRes) => {
        const tempToken = loginRes.body.tempToken;
        // Assuming MFA is enabled for this user, generate a token for verification
        cy.task('generateMfaToken', registerRes.body.mfaSecret).then((mfaToken) => {
          cy.request({
            method: 'POST',
            url: '/api/auth/verify-mfa',
            headers: { Authorization: `Bearer ${tempToken}` },
            body: { token: mfaToken },
          }).then((mfaVerifyRes) => {
            userToken = mfaVerifyRes.body.accessToken;
            // Set the token in local storage or session for the frontend to pick up
            cy.setLocalStorage('authToken', userToken);
            cy.visit('/dashboard'); // Assuming accounts are managed from the dashboard or a dedicated page
          });
        });
      });
    });
  });

  it('should allow a logged-in user to add a new checking account with a starting balance', () => {
    cy.contains('Add New Account').click(); // Assuming a button to add accounts
    cy.url().should('include', '/accounts/add'); // Assuming a dedicated add account page

    cy.get('input[name="accountName"]').type('My New Checking');
    cy.get('select[name="accountType"]').select('Checking');
    cy.get('input[name="initialBalance"]').type('2500.50');
    cy.get('button[type="submit"]').click();

    // Assertions for successful account creation and display on dashboard
    cy.url().should('include', '/dashboard'); // Redirect back to dashboard
    cy.contains('Account added successfully').should('be.visible'); // Assuming a success toast/message
    cy.get('.account-list').should('contain', 'My New Checking');
    cy.get('.account-list').contains('My New Checking').parent().should('contain', '$2,500.50');
  });

  it('should display error messages for invalid account creation attempts', () => {
    cy.contains('Add New Account').click();
    cy.url().should('include', '/accounts/add');

    // Attempt with negative balance
    cy.get('input[name="accountName"]').type('Invalid Account');
    cy.get('select[name="accountType"]').select('Savings');
    cy.get('input[name="initialBalance"]').type('-100.00');
    cy.get('button[type="submit"]').click();

    cy.contains('Initial balance cannot be negative.').should('be.visible');
    cy.url().should('include', '/accounts/add'); // Should stay on the add account page
  });

  it('should display current balances for each account on the dashboard', () => {
    // Add a few accounts directly via API to ensure they are present
    cy.request({
      method: 'POST',
      url: '/api/accounts',
      headers: { Authorization: `Bearer ${userToken}` },
      body: { name: 'Savings Fund', type: 'Savings', initialBalance: 5000.00 },
    });
    cy.request({
      method: 'POST',
      url: '/api/accounts',
      headers: { Authorization: `Bearer ${userToken}` },
      body: { name: 'Credit Card', type: 'Credit Card', initialBalance: -300.00 },
    });

    cy.reload(); // Reload dashboard to fetch new accounts

    cy.get('.account-list').should('contain', 'Savings Fund');
    cy.get('.account-list').contains('Savings Fund').parent().should('contain', '$5,000.00');

    cy.get('.account-list').should('contain', 'Credit Card');
    cy.get('.account-list').contains('Credit Card').parent().should('contain', '$-300.00'); // Or formatted as ($300.00)
  });
});
