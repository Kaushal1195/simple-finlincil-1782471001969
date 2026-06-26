import React, { useState } from 'react';
import Card from '../components/Card';

const Transactions = () => {
  const [transactions, setTransactions] = useState([
    { id: 1, date: '2023-10-26', description: 'Groceries (SuperMart)', amount: -75.50, category: 'Food', account: 'Checking' },
    { id: 2, date: '2023-10-25', description: 'Freelance Project Payment', amount: 1200.00, category: 'Income', account: 'Savings' },
    { id: 3, date: '2023-10-24', description: 'Electricity Bill', amount: -120.00, category: 'Utilities', account: 'Checking' },
    { id: 4, date: '2023-10-24', description: 'Coffee Shop', amount: -5.75, category: 'Dining Out', account: 'Credit Card' },
    { id: 5, date: '2023-10-23', description: 'Salary', amount: 2300.00, category: 'Income', account: 'Checking' },
  ]);

  const [newTransaction, setNewTransaction] = useState({
    date: new Date().toISOString().slice(0, 10),
    description: '',
    amount: '',
    category: 'Food',
    account: 'Checking',
    type: 'expense' // 'expense' or 'income'
  });
  const [showAddForm, setShowAddForm] = useState(false);

  const categories = ['Food', 'Utilities', 'Transport', 'Dining Out', 'Entertainment', 'Shopping', 'Health', 'Income', 'Other'];
  const accounts = ['Checking', 'Savings', 'Credit Card']; // Dummy accounts

  const handleAddTransaction = (e) => {
    e.preventDefault();
    const amount = parseFloat(newTransaction.amount);
    if (newTransaction.description && !isNaN(amount) && amount !== 0) {
      const finalAmount = newTransaction.type === 'expense' ? -Math.abs(amount) : Math.abs(amount);
      setTransactions([...transactions, { ...newTransaction, id: transactions.length + 1, amount: finalAmount }]);
      setNewTransaction({
        date: new Date().toISOString().slice(0, 10),
        description: '',
        amount: '',
        category: 'Food',
        account: 'Checking',
        type: 'expense'
      });
      setShowAddForm(false);
    } else {
      alert('Please enter a valid description and amount.');
    }
  };

  const handleImportCSV = () => {
    alert('CSV Import functionality is not yet implemented. (Simulated)');
    // In a real app, you'd open a file input and parse the CSV.
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-bold text-text">Your Transactions</h2>
        <div className="flex space-x-3">
          <button
            onClick={handleImportCSV}
            className="bg-gray-200 hover:bg-gray-300 text-text font-bold py-2 px-4 rounded-md shadow-sm transition-colors duration-200"
          >
            Import CSV
          </button>
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="bg-primary hover:bg-secondary text-white font-bold py-2 px-4 rounded-md shadow-md transition-colors duration-200"
          >
            {showAddForm ? 'Cancel' : 'Add New Transaction'}
          </button>
        </div>
      </div>

      {showAddForm && (
        <Card className="mb-6">
          <h3 className="text-xl font-semibold text-text mb-4">Add New Transaction</h3>
          <form onSubmit={handleAddTransaction} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="transDate" className="block text-sm font-medium text-text-light">Date</label>
              <input
                type="date"
                id="transDate"
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
                value={newTransaction.date}
                onChange={(e) => setNewTransaction({ ...newTransaction, date: e.target.value })}
                required
              />
            </div>
            <div>
              <label htmlFor="transDescription" className="block text-sm font-medium text-text-light">Description</label>
              <input
                type="text"
                id="transDescription"
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
                value={newTransaction.description}
                onChange={(e) => setNewTransaction({ ...newTransaction, description: e.target.value })}
                required
              />
            </div>
            <div>
              <label htmlFor="transAmount" className="block text-sm font-medium text-text-light">Amount</label>
              <input
                type="number"
                id="transAmount"
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
                value={newTransaction.amount}
                onChange={(e) => setNewTransaction({ ...newTransaction, amount: e.target.value })}
                step="0.01"
                required
              />
            </div>
            <div>
              <label htmlFor="transCategory" className="block text-sm font-medium text-text-light">Category</label>
              <select
                id="transCategory"
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
                value={newTransaction.category}
                onChange={(e) => setNewTransaction({ ...newTransaction, category: e.target.value })}
              >
                {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="transAccount" className="block text-sm font-medium text-text-light">Account</label>
              <select
                id="transAccount"
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
                value={newTransaction.account}
                onChange={(e) => setNewTransaction({ ...newTransaction, account: e.target.value })}
              >
                {accounts.map(acc => <option key={acc} value={acc}>{acc}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="transType" className="block text-sm font-medium text-text-light">Type</label>
              <select
                id="transType"
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
                value={newTransaction.type}
                onChange={(e) => setNewTransaction({ ...newTransaction, type: e.target.value })}
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </div>
            <div className="md:col-span-3 flex justify-end">
              <button
                type="submit"
                className="bg-primary hover:bg-secondary text-white font-bold py-2 px-6 rounded-md shadow-md transition-colors duration-200"
              >
                Save Transaction
              </button>
            </div>
          </form>
        </Card>
      )}

      <Card>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-text-light uppercase tracking-wider">
                  Date
                </th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-text-light uppercase tracking-wider">
                  Description
                </th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-text-light uppercase tracking-wider">
                  Category
                </th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-text-light uppercase tracking-wider">
                  Account
                </th>
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-text-light uppercase tracking-wider">
                  Amount
                </th>
                <th scope="col" className="relative px-6 py-3">
                  <span className="sr-only">Edit</span>
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {transactions.map((transaction) => (
                <tr key={transaction.id}>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-text-light">{transaction.date}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-text">{transaction.description}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-text-light">{transaction.category}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-text-light">{transaction.account}</td>
                  <td className={`px-6 py-4 whitespace-nowrap text-right text-sm font-semibold ${transaction.amount < 0 ? 'text-red-600' : 'text-green-600'}`}>
                    {transaction.amount < 0 ? '-' : '+'}${Math.abs(transaction.amount).toFixed(2)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button className="text-primary hover:text-secondary mr-2">Edit</button>
                    <button className="text-red-500 hover:text-red-700">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

export default Transactions;
