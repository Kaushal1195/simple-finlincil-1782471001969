// Cypress test suite for Financial Reporting & Insights (Dashboard) frontend
describe('Dashboard UI - Financial Reporting & Insights', () => {
  let userToken;
  let userId;
  let checkingAccount;
  let incomeCategory;
  let expenseCategory;

  beforeEach(() => {
    // Seed a user and log them in
    const email = `dashboarduser_${Date.now()}@example.com`;
    const password = 'DashboardPassword123!';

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

            // Create account and categories
            cy.request({
              method: 'POST',
              url: '/api/accounts',
              headers: { Authorization: `Bearer ${userToken}` },
              body: { name: 'Dashboard Checking', type: 'Checking', initialBalance: 0.00 },
            }).then((accountRes) => {
              checkingAccount = accountRes.body;
            });

            cy.request({
              method: 'POST',
              url: '/api/categories',
              headers: { Authorization: `Bearer ${userToken}` },
              body: { name: 'Salary', type: 'Income' },
            }).then((categoryRes) => {
              incomeCategory = categoryRes.body;
            });

            cy.request({
              method: 'POST',
              url: '/api/categories',
              headers: { Authorization: `Bearer ${userToken}` },
              body: { name: 'Rent', type: 'Expense' },
            }).then((categoryRes) => {
              expenseCategory = categoryRes.body;
            });

            // Add transactions for the current period
            const today = new Date();
            cy.request({
              method: 'POST',
              url: '/api/transactions',
              headers: { Authorization: `Bearer ${userToken}` },
              body: {
                accountId: checkingAccount.id,
                categoryId: incomeCategory.id,
                amount: 3000.00,
                type: 'Income',
                description: 'Monthly Paycheck',
                date: today.toISOString(),
              },
            });
            cy.request({
              method: 'POST',
              url: '/api/transactions',
              headers: { Authorization: `Bearer ${userToken}` },
              body: {
                accountId: checkingAccount.id,
                categoryId: expenseCategory.id,
                amount: 1500.00,
                type: 'Expense',
                description: 'Monthly Rent',
                date: today.toISOString(),
              },
            });
            cy.request({
              method: 'POST',
              url: '/api/transactions',
              headers: { Authorization: `Bearer ${userToken}` },
              body: {
                accountId: checkingAccount.id,
                categoryId: expenseCategory.id,
                amount: 200.00,
                type: 'Expense',
                description: 'Utilities',
                date: today.toISOString(),
              },
            });

            cy.visit('/dashboard'); // Navigate to the dashboard
          });
        });
      });
    });
  });

  it('should display a summary of total income, total expenses, and net balance for the current period', () => {
    // Expected values based on seeded transactions
    const expectedIncome = '3,000.00';
    const expectedExpenses = '1,700.00'; // 1500 + 200
    const expectedNetBalance = '1,300.00'; // 3000 - 1700

    cy.get('.dashboard-summary').should('be.visible');
    cy.get('.dashboard-summary .total-income').should('contain', `$${expectedIncome}`);
    cy.get('.dashboard-summary .total-expenses').should('contain', `$${expectedExpenses}`);
    cy.get('.dashboard-summary .net-balance').should('contain', `$${expectedNetBalance}`);
  });

  it('should display "0.00" for all summary values if no transactions exist for the current period', () => {
    // Create a new user with no transactions
    const email = `empty_dashboard_${Date.now()}@example.com`;
    const password = 'EmptyDashboard123!';

    cy.request('POST', '/api/auth/register', { email, password }).then((registerRes) => {
      cy.request('POST', '/api/auth/login', { email, password }).then((loginRes) => {
        const tempToken = loginRes.body.tempToken;
        cy.task('generateMfaToken', registerRes.body.mfaSecret).then((mfaToken) => {
          cy.request({
            method: 'POST',
            url: '/api/auth/verify-mfa',
            headers: { Authorization: `Bearer ${tempToken}` },
            body: { token: mfaToken },
          }).then((mfaVerifyRes) => {
            const newUserToken = mfaVerifyRes.body.accessToken;
            cy.setLocalStorage('authToken', newUserToken);
            cy.visit('/dashboard');
          });
        });
      });
    });

    cy.get('.dashboard-summary').should('be.visible');
    cy.get('.dashboard-summary .total-income').should('contain', '$0.00');
    cy.get('.dashboard-summary .total-expenses').should('contain', '$0.00');
    cy.get('.dashboard-summary .net-balance').should('contain', '$0.00');
  });

  it('should display spending trends by category over time (e.g., a chart)', () => {
    cy.get('.spending-trends-chart').should('be.visible');
    // This test would typically involve checking for the presence of chart elements
    // or making sure the data points are rendered correctly.
    // For example, checking if a specific category label is present on the chart.
    cy.get('.spending-trends-chart').contains('Rent').should('be.visible');
    cy.get('.spending-trends-chart').contains('Salary').should('be.visible');
    // More advanced checks might involve snapshot testing of the chart or
    // verifying data points if the chart library exposes them.
  });

  it('should display budget adherence report (e.g., a list or chart)', () => {
    // Create a budget for the expense category
    cy.request({
      method: 'POST',
      url: '/api/budgets',
      headers: { Authorization: `Bearer ${userToken}` },
      body: {
        categoryId: expenseCategory.id,
        amount: 1600.00, // Budget less than actual spending (1700)
        period: 'Monthly',
        startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
      },
    });

    cy.reload(); // Reload dashboard to fetch budget data

    cy.get('.budget-adherence-report').should('be.visible');
    cy.get('.budget-adherence-report').contains('Rent').should('be.visible');
    cy.get('.budget-adherence-report').contains('Budget: $1,600.00').should('be.visible');
    cy.get('.budget-adherence-report').contains('Spent: $1,700.00').should('be.visible');
    cy.get('.budget-adherence-report').contains('Status: Over Budget').should('be.visible');
  });
});
