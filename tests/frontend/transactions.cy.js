// Cypress test suite for Transaction Tracking & Categorization frontend
describe('Transactions UI - Tracking & Categorization', () => {
  let userToken;
  let userId;
  let checkingAccount;
  let groceriesCategory;

  beforeEach(() => {
    // Seed a user and log them in
    const email = `transactionuser_${Date.now()}@example.com`;
    const password = 'TransactionPassword123!';

    cy.request('POST', '/api/auth/register', { email, password }).then((registerRes) => {
      userId = registerRes.body.userId;
      cy.request('POST', '/api/auth/login', { email, password }).then((loginRes) => {
        const tempToken = loginRes.body.tempToken;
        cy.task('generateMfaToken', registerRes.body.mfaSecret).then((mfaToken) => {
          cy.request({
            method: 'POST',
            url: '/api/auth/verify-mfa',
            headers: { Authorization: `Bearer ${tempToken}` },
            body: { token: mfaToken },
          }).then((mfaVerifyRes) => {
            userToken = mfaVerifyRes.body.accessToken;
            cy.setLocalStorage('authToken', userToken);

            // Create a checking account and a category via API
            cy.request({
              method: 'POST',
              url: '/api/accounts',
              headers: { Authorization: `Bearer ${userToken}` },
              body: { name: 'Primary Checking', type: 'Checking', initialBalance: 1000.00 },
            }).then((accountRes) => {
              checkingAccount = accountRes.body;
            });

            cy.request({
              method: 'POST',
              url: '/api/categories',
              headers: { Authorization: `Bearer ${userToken}` },
              body: { name: 'Groceries', type: 'Expense' },
            }).then((categoryRes) => {
              groceriesCategory = categoryRes.body;
            });

            cy.visit('/transactions/add'); // Assuming a page for adding transactions
          });
        });
      });
    });
  });

  it('should allow a logged-in user to manually enter an expense transaction', () => {
    cy.get('select[name="accountId"]').select(checkingAccount.name);
    cy.get('select[name="categoryId"]').select(groceriesCategory.name);
    cy.get('input[name="amount"]').type('50.00');
    cy.get('input[name="description"]').type('Weekly grocery run');
    cy.get('input[name="date"]').type('2023-11-15'); // Use a specific date for consistency
    cy.get('select[name="type"]').select('Expense');
    cy.get('button[type="submit"]').click();

    cy.contains('Transaction added successfully').should('be.visible'); // Assuming a success message
    cy.url().should('include', '/transactions'); // Redirect to transactions list or dashboard

    // Verify the transaction appears in the list (if on a list page)
    cy.visit('/transactions'); // Go to transactions list
    cy.get('.transaction-list').should('contain', 'Weekly grocery run');
    cy.get('.transaction-list').contains('Weekly grocery run').parent().should('contain', '- $50.00');
    cy.get('.transaction-list').contains('Weekly grocery run').parent().should('contain', 'Groceries');

    // Verify account balance update on dashboard
    cy.visit('/dashboard');
    cy.get('.account-list').contains('Primary Checking').parent().should('contain', '$950.00'); // 1000 - 50
  });

  it('should display error messages for invalid manual transaction entry', () => {
    cy.get('select[name="accountId"]').select(checkingAccount.name);
    cy.get('select[name="categoryId"]').select(groceriesCategory.name);
    cy.get('input[name="amount"]').type('-10.00'); // Negative amount
    cy.get('input[name="description"]').type('Invalid transaction');
    cy.get('input[name="date"]').type('2023-11-15');
    cy.get('select[name="type"]').select('Expense');
    cy.get('button[type="submit"]').click();

    cy.contains('Transaction amount must be positive.').should('be.visible');
    cy.url().should('include', '/transactions/add'); // Should stay on the add transaction page
  });

  it('should allow a logged-in user to upload a CSV file containing multiple transactions', () => {
    // Create a dummy CSV file in the fixtures folder
    const csvContent = `Date,Description,Amount,Type,Category,Account
2023-11-01,Coffee,4.50,Expense,Dining Out,Primary Checking
2023-11-02,Freelance Income,200.00,Income,Work,Primary Checking`;
    cy.writeFile('cypress/fixtures/transactions_import.csv', csvContent);

    // Create categories if they don't exist for the user
    cy.request({
      method: 'POST',
      url: '/api/categories',
      headers: { Authorization: `Bearer ${userToken}` },
      body: { name: 'Dining Out', type: 'Expense' },
      failOnStatusCode: false, // Allow 409 if already exists
    });
    cy.request({
      method: 'POST',
      url: '/api/categories',
      headers: { Authorization: `Bearer ${userToken}` },
      body: { name: 'Work', type: 'Income' },
      failOnStatusCode: false,
    });

    cy.visit('/transactions/import'); // Assuming a dedicated import page

    // Attach the CSV file
    cy.get('input[type="file"]').selectFile('cypress/fixtures/transactions_import.csv');
    cy.get('button[type="submit"]').click();

    cy.contains('Transactions imported successfully.').should('be.visible');
    cy.url().should('include', '/transactions'); // Redirect to transactions list or dashboard

    // Verify transactions appear in the list
    cy.visit('/transactions');
    cy.get('.transaction-list').should('contain', 'Coffee');
    cy.get('.transaction-list').should('contain', 'Freelance Income');

    // Verify account balance update on dashboard
    cy.visit('/dashboard');
    // Initial: 1000.00, Coffee: -4.50, Freelance: +200.00 => 1195.50
    cy.get('.account-list').contains('Primary Checking').parent().should('contain', '$1,195.50');
  });

  it('should display error messages for invalid CSV file upload', () => {
    const invalidCsvContent = `Date,Description,Amount,Type,INVALID_CATEGORY_HEADER,Account
2023-11-01,Bad Data,10.00,Expense,Misc,Primary Checking`;
    cy.writeFile('cypress/fixtures/invalid_transactions.csv', invalidCsvContent);

    cy.visit('/transactions/import');
    cy.get('input[type="file"]').selectFile('cypress/fixtures/invalid_transactions.csv');
    cy.get('button[type="submit"]').click();

    cy.contains('CSV file is missing required headers: Category').should('be.visible');
    cy.url().should('include', '/transactions/import'); // Should stay on import page
  });
});
