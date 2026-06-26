import React, { useState } from 'react';
import Card from '../components/Card';

const Reports = () => {
  const [reportType, setReportType] = useState('spendingByCategory');
  const [timePeriod, setTimePeriod] = useState('month');

  const handleGenerateReport = () => {
    alert(`Generating ${reportType} report for the last ${timePeriod}. (Simulated)`);
    // In a real app, you'd fetch data and render charts/tables.
  };

  const handleExportData = () => {
    alert(`Exporting data for the last ${timePeriod}. (Simulated CSV download)`);
    // In a real app, you'd trigger a backend endpoint to generate and download a CSV.
  };

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-text mb-4">Financial Reports & Insights</h2>

      <Card>
        <h3 className="text-xl font-semibold text-text mb-4">Generate Report</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div>
            <label htmlFor="reportType" className="block text-sm font-medium text-text-light">Report Type</label>
            <select
              id="reportType"
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
            >
              <option value="spendingByCategory">Spending by Category</option>
              <option value="incomeVsExpense">Income vs. Expense</option>
              <option value="budgetAdherence">Budget Adherence</option>
              <option value="accountBalances">Account Balances Over Time</option>
            </select>
          </div>
          <div>
            <label htmlFor="timePeriod" className="block text-sm font-medium text-text-light">Time Period</label>
            <select
              id="timePeriod"
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
              value={timePeriod}
              onChange={(e) => setTimePeriod(e.target.value)}
            >
              <option value="week">Last 7 Days</option>
              <option value="month">Last 30 Days</option>
              <option value="quarter">Last 90 Days</option>
              <option value="year">Last 365 Days</option>
              <option value="all">All Time</option>
            </select>
          </div>
        </div>
        <div className="flex justify-end space-x-3">
          <button
            onClick={handleGenerateReport}
            className="bg-primary hover:bg-secondary text-white font-bold py-2 px-6 rounded-md shadow-md transition-colors duration-200"
          >
            View Report
          </button>
          <button
            onClick={handleExportData}
            className="bg-gray-200 hover:bg-gray-300 text-text font-bold py-2 px-6 rounded-md shadow-sm transition-colors duration-200"
          >
            Export Data (CSV)
          </button>
        </div>
      </Card>

      <Card>
        <h3 className="text-xl font-semibold text-text mb-4">Report Preview / Chart Placeholder</h3>
        <div className="bg-gray-100 p-8 rounded-md text-center text-text-light h-64 flex items-center justify-center">
          <p>
            {`A dynamic chart or table for "${reportType}" for the last "${timePeriod}" would appear here.`}
            <br />
            (e.g., Bar chart for spending categories, Line chart for income/expense trends)
          </p>
        </div>
      </Card>

      <Card>
        <h3 className="text-xl font-semibold text-text mb-4">Key Insights</h3>
        <ul className="list-disc list-inside text-text-light space-y-2">
          <li>Your "Dining Out" expenses are currently 25% over budget this month.</li>
          <li>Income has increased by 15% compared to the previous quarter.</li>
          <li>You've saved an average of $500 per month over the last 6 months.</li>
          <li>Consider reviewing your "Shopping" category for potential savings.</li>
        </ul>
      </Card>
    </div>
  );
};

export default Reports;
