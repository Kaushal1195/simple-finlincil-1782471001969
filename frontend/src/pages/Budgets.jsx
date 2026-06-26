import React, { useState } from 'react';
import Card from '../components/Card';

const Budgets = () => {
  const [budgets, setBudgets] = useState([
    { id: 1, category: 'Food', limit: 400, spent: 300, period: 'Monthly' },
    { id: 2, category: 'Dining Out', limit: 200, spent: 250, period: 'Monthly' },
    { id: 3, category: 'Transport', limit: 150, spent: 80, period: 'Monthly' },
    { id: 4, category: 'Entertainment', limit: 100, spent: 50, period: 'Monthly' },
  ]);

  const [newBudget, setNewBudget] = useState({
    category: 'Food',
    limit: '',
    period: 'Monthly',
  });
  const [showAddForm, setShowAddForm] = useState(false);

  const categories = ['Food', 'Utilities', 'Transport', 'Dining Out', 'Entertainment', 'Shopping', 'Health', 'Other'];
  const periods = ['Monthly', 'Weekly', 'Annually'];

  const handleAddBudget = (e) => {
    e.preventDefault();
    const limit = parseFloat(newBudget.limit);
    if (newBudget.category && !isNaN(limit) && limit > 0) {
      setBudgets([...budgets, { ...newBudget, id: budgets.length + 1, limit, spent: 0 }]);
      setNewBudget({ category: 'Food', limit: '', period: 'Monthly' });
      setShowAddForm(false);
    } else {
      alert('Please enter a valid category and a positive budget limit.');
    }
  };

  const handleDeleteBudget = (id) => {
    if (window.confirm('Are you sure you want to delete this budget?')) {
      setBudgets(budgets.filter(budget => budget.id !== id));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-bold text-text">Your Budgets</h2>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="bg-primary hover:bg-secondary text-white font-bold py-2 px-4 rounded-md shadow-md transition-colors duration-200"
        >
          {showAddForm ? 'Cancel' : 'Create New Budget'}
        </button>
      </div>

      {showAddForm && (
        <Card className="mb-6">
          <h3 className="text-xl font-semibold text-text mb-4">Create New Budget</h3>
          <form onSubmit={handleAddBudget} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="budgetCategory" className="block text-sm font-medium text-text-light">Category</label>
              <select
                id="budgetCategory"
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
                value={newBudget.category}
                onChange={(e) => setNewBudget({ ...newBudget, category: e.target.value })}
              >
                {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="budgetLimit" className="block text-sm font-medium text-text-light">Budget Limit ($)</label>
              <input
                type="number"
                id="budgetLimit"
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
                value={newBudget.limit}
                onChange={(e) => setNewBudget({ ...newBudget, limit: e.target.value })}
                step="0.01"
                required
              />
            </div>
            <div>
              <label htmlFor="budgetPeriod" className="block text-sm font-medium text-text-light">Period</label>
              <select
                id="budgetPeriod"
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
                value={newBudget.period}
                onChange={(e) => setNewBudget({ ...newBudget, period: e.target.value })}
              >
                {periods.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div className="md:col-span-3 flex justify-end">
              <button
                type="submit"
                className="bg-primary hover:bg-secondary text-white font-bold py-2 px-6 rounded-md shadow-md transition-colors duration-200"
              >
                Save Budget
              </button>
            </div>
          </form>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {budgets.map((budget) => {
          const progress = (budget.spent / budget.limit) * 100;
          const isOverBudget = progress > 100;
          return (
            <Card key={budget.id}>
              <div className="flex justify-between items-start mb-2">
                <div>
                  <h3 className="text-xl font-semibold text-text">{budget.category}</h3>
                  <p className="text-sm text-text-light">{budget.period} Budget</p>
                </div>
                <div className="flex space-x-2">
                  <button className="text-primary hover:text-secondary">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                      <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zm-6.707 6.707L10.293 17H3v-7.293l6.707-6.707 2.828 2.828z" />
                    </svg>
                  </button>
                  <button onClick={() => handleDeleteBudget(budget.id)} className="text-red-500 hover:text-red-700">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                  </button>
                </div>
              </div>
              <p className="text-2xl font-bold text-primary mb-2">
                ${budget.spent.toFixed(2)} / ${budget.limit.toFixed(2)}
              </p>
              <div className="w-full bg-gray-200 rounded-full h-2.5 mb-2">
                <div
                  className={`h-2.5 rounded-full ${isOverBudget ? 'bg-red-500' : 'bg-primary'}`}
                  style={{ width: `${Math.min(progress, 100)}%` }}
                ></div>
              </div>
              {isOverBudget ? (
                <p className="text-sm text-red-500">
                  Over budget by ${Math.abs(budget.spent - budget.limit).toFixed(2)}
                </p>
              ) : (
                <p className="text-sm text-text-light">
                  {((budget.limit - budget.spent)).toFixed(2)} remaining
                </p>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
};

export default Budgets;
