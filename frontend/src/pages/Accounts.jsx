import React, { useState } from 'react';
import Card from '../components/Card';

const Accounts = () => {
  const [accounts, setAccounts] = useState([
    { id: 1, name: 'Checking Account', type: 'Checking', balance: 1250.75, currency: 'USD' },
    { id: 2, name: 'Savings Account', type: 'Savings', balance: 5000.00, currency: 'USD' },
    { id: 3, name: 'Credit Card (Visa)', type: 'Credit Card', balance: -300.50, currency: 'USD' },
  ]);

  const [newAccount, setNewAccount] = useState({ name: '', type: 'Checking', balance: 0, currency: 'USD' });
  const [showAddForm, setShowAddForm] = useState(false);

  const handleAddAccount = (e) => {
    e.preventDefault();
    if (newAccount.name && newAccount.balance >= 0) {
      setAccounts([...accounts, { ...newAccount, id: accounts.length + 1 }]);
      setNewAccount({ name: '', type: 'Checking', balance: 0, currency: 'USD' });
      setShowAddForm(false);
    } else {
      alert('Please enter a valid account name and a non-negative balance.');
    }
  };

  const handleDeleteAccount = (id) => {
    if (window.confirm('Are you sure you want to delete this account?')) {
      setAccounts(accounts.filter(account => account.id !== id));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-text">Your Financial Accounts</h2>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="bg-primary hover:bg-secondary text-white font-bold py-2 px-4 rounded-md shadow-md transition-colors duration-200"
        >
          {showAddForm ? 'Cancel' : 'Add New Account'}
        </button>
      </div>

      {showAddForm && (
        <Card className="mb-6">
          <h3 className="text-xl font-semibold text-text mb-4">Add New Account</h3>
          <form onSubmit={handleAddAccount} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="accountName" className="block text-sm font-medium text-text-light">Account Name</label>
              <input
                type="text"
                id="accountName"
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
                value={newAccount.name}
                onChange={(e) => setNewAccount({ ...newAccount, name: e.target.value })}
                required
              />
            </div>
            <div>
              <label htmlFor="accountType" className="block text-sm font-medium text-text-light">Account Type</label>
              <select
                id="accountType"
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
                value={newAccount.type}
                onChange={(e) => setNewAccount({ ...newAccount, type: e.target.value })}
              >
                <option>Checking</option>
                <option>Savings</option>
                <option>Credit Card</option>
                <option>Investment</option>
                <option>Cash</option>
              </select>
            </div>
            <div>
              <label htmlFor="initialBalance" className="block text-sm font-medium text-text-light">Initial Balance</label>
              <input
                type="number"
                id="initialBalance"
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
                value={newAccount.balance}
                onChange={(e) => setNewAccount({ ...newAccount, balance: parseFloat(e.target.value) || 0 })}
                step="0.01"
                required
              />
            </div>
            <div>
              <label htmlFor="currency" className="block text-sm font-medium text-text-light">Currency</label>
              <input
                type="text"
                id="currency"
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
                value={newAccount.currency}
                onChange={(e) => setNewAccount({ ...newAccount, currency: e.target.value })}
                maxLength="3"
                required
              />
            </div>
            <div className="md:col-span-2 flex justify-end">
              <button
                type="submit"
                className="bg-primary hover:bg-secondary text-white font-bold py-2 px-6 rounded-md shadow-md transition-colors duration-200"
              >
                Save Account
              </button>
            </div>
          </form>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {accounts.map((account) => (
          <Card key={account.id}>
            <div className="flex justify-between items-start mb-2">
              <div>
                <h3 className="text-xl font-semibold text-text">{account.name}</h3>
                <p className="text-sm text-text-light">{account.type}</p>
              </div>
              <div className="flex space-x-2">
                <button className="text-primary hover:text-secondary">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zm-6.707 6.707L10.293 17H3v-7.293l6.707-6.707 2.828 2.828z" />
                  </svg>
                </button>
                <button onClick={() => handleDeleteAccount(account.id)} className="text-red-500 hover:text-red-700">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                </button>
              </div>
            </div>
            <p className={`text-3xl font-bold ${account.balance < 0 ? 'text-red-600' : 'text-primary'}`}>
              {account.currency} {account.balance.toFixed(2)}
            </p>
          </Card>
        ))}
      </div>
    </div>
  );
};

export default Accounts;
