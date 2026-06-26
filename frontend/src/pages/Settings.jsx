import React, { useState } from 'react';
import Card from '../components/Card';

const Settings = () => {
  const [email, setEmail] = useState('john.doe@example.com');
  const [mfaEnabled, setMfaEnabled] = useState(true);
  const [currency, setCurrency] = useState('USD');
  const [notificationEnabled, setNotificationEnabled] = useState(true);

  const handleSaveProfile = (e) => {
    e.preventDefault();
    alert('Profile settings saved! (Simulated)');
    console.log('Profile settings saved:', { email, mfaEnabled, currency, notificationEnabled });
  };

  const handleChangePassword = () => {
    alert('Password change initiated. Check your email for instructions. (Simulated)');
  };

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-text mb-4">Settings</h2>

      <Card>
        <h3 className="text-xl font-semibold text-text mb-4">Profile Information</h3>
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-text-light">Email Address</label>
            <input
              type="email"
              id="email"
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="currency" className="block text-sm font-medium text-text-light">Default Currency</label>
            <select
              id="currency"
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
            >
              <option value="USD">USD - United States Dollar</option>
              <option value="EUR">EUR - Euro</option>
              <option value="GBP">GBP - British Pound</option>
              <option value="JPY">JPY - Japanese Yen</option>
              <option value="CAD">CAD - Canadian Dollar</option>
            </select>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="bg-primary hover:bg-secondary text-white font-bold py-2 px-6 rounded-md shadow-md transition-colors duration-200"
            >
              Save Profile
            </button>
          </div>
        </form>
      </Card>

      <Card>
        <h3 className="text-xl font-semibold text-text mb-4">Security</h3>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-text-light">Multi-Factor Authentication (MFA)</span>
            <label htmlFor="mfaToggle" className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                id="mfaToggle"
                className="sr-only peer"
                checked={mfaEnabled}
                onChange={(e) => setMfaEnabled(e.target.checked)}
              />
              <div className="w-11 h-6 bg-gray-200 rounded-full peer peer-focus:ring-4 peer-focus:ring-primary peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
              <span className="ml-3 text-sm font-medium text-text-light">{mfaEnabled ? 'Enabled' : 'Disabled'}</span>
            </label>
          </div>
          <div>
            <button
              onClick={handleChangePassword}
              className="bg-gray-200 hover:bg-gray-300 text-text font-bold py-2 px-4 rounded-md shadow-sm transition-colors duration-200"
            >
              Change Password
            </button>
          </div>
        </div>
      </Card>

      <Card>
        <h3 className="text-xl font-semibold text-text mb-4">Notifications</h3>
        <div className="flex items-center justify-between">
          <span className="text-text-light">Enable Email Notifications</span>
          <label htmlFor="notificationToggle" className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              id="notificationToggle"
              className="sr-only peer"
              checked={notificationEnabled}
              onChange={(e) => setNotificationEnabled(e.target.checked)}
            />
            <div className="w-11 h-6 bg-gray-200 rounded-full peer peer-focus:ring-4 peer-focus:ring-primary peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
            <span className="ml-3 text-sm font-medium text-text-light">{notificationEnabled ? 'Enabled' : 'Disabled'}</span>
          </label>
        </div>
      </Card>
    </div>
  );
};

export default Settings;
