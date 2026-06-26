import React from 'react';
import Card from '../components/Card';

const Dashboard = () => {
  // Dummy data for demonstration
  const totalIncome = 3500;
  const totalExpenses = 1800;
  const netBalance = totalIncome - totalExpenses;

  const recentTransactions = [
    { id: 1, description: 'Groceries', amount: -75.50, type: 'expense', date: '2023-10-26' },
    { id: 2, description: 'Freelance Project Payment', amount: 1200.00, type: 'income', date: '2023-10-25' },
    { id: 3, description: 'Utilities Bill', amount: -120.00, type: 'expense', date: '2023-10-24' },
    { id: 4, description: 'Coffee Shop', amount: -5.75, type: 'expense', date: '2023-10-24' },
  ];

  const budgetStatus = [
    { category: 'Groceries', spent: 300, limit: 400, progress: 75 },
    { category: 'Dining Out', spent: 250, limit: 200, progress: 125 }, // Over budget
    { category: 'Transport', spent: 80, limit: 150, progress: 53 },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card title="Total Income" value={`$${totalIncome.toFixed(2)}`} description="This month's earnings" />
        <Card title="Total Expenses" value={`$${totalExpenses.toFixed(2)}`} description="This month's spending" />
        <Card title="Net Balance" value={`$${netBalance.toFixed(2)}`} description="Income - Expenses" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Recent Transactions">
          <ul className="divide-y divide-gray-200">
            {recentTransactions.map((transaction) => (
              <li key={transaction.id} className="py-3 flex justify-between items-center">
                <div>
                  <p className="font-medium text-text">{transaction.description}</p>
                  <p className="text-sm text-text-light">{transaction.date}</p>
                </div>
                <p className={`font-semibold ${transaction.type === 'income' ? 'text-green-600' : 'text-red-600'}`}>
                  {transaction.type === 'income' ? '+' : '-'}${Math.abs(transaction.amount).toFixed(2)}
                </p>
              </li>
            ))}
          </ul>
          <button className="mt-4 w-full text-center text-primary hover:text-secondary font-medium">
            View All Transactions
          </button>
        </Card>

        <Card title="Budget Overview">
          <ul className="space-y-4">
            {budgetStatus.map((budget) => (
              <li key={budget.category}>
                <div className="flex justify-between items-center mb-1">
                  <span className="font-medium text-text">{budget.category}</span>
                  <span className={`text-sm font-semibold ${budget.progress > 100 ? 'text-red-600' : 'text-primary'}`}>
                    ${budget.spent.toFixed(2)} / ${budget.limit.toFixed(2)}
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2.5">
                  <div
                    className={`h-2.5 rounded-full ${budget.progress > 100 ? 'bg-red-500' : 'bg-primary'}`}
                    style={{ width: `${Math.min(budget.progress, 100)}%` }}
                  ></div>
                </div>
                {budget.progress > 100 && (
                  <p className="text-xs text-red-500 mt-1">
                    You've exceeded your budget by ${Math.abs(budget.spent - budget.limit).toFixed(2)}!
                  </p>
                )}
              </li>
            ))}
          </ul>
          <button className="mt-4 w-full text-center text-primary hover:text-secondary font-medium">
            Manage Budgets
          </button>
        </Card>
      </div>
    </div>
  );
};

export default Dashboard;
