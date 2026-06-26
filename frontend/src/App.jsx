import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Accounts from './pages/Accounts';
import Transactions from './pages/Transactions';
import Budgets from './pages/Budgets';
import Reports from './pages/Reports';
import Settings from './pages/Settings';

// A simple mock authentication state
const isAuthenticated = true; // Set to false to see the Auth page first

const App = () => {
  return (
    <Router>
      <Routes>
        <Route path="/auth" element={<Auth />} />

        {/* Protected Routes */}
        <Route
          path="/*"
          element={
            isAuthenticated ? (
              <Routes>
                <Route path="/" element={<Layout title="Dashboard"><Dashboard /></Layout>} />
                <Route path="/accounts" element={<Layout title="Accounts"><Accounts /></Layout>} />
                <Route path="/transactions" element={<Layout title="Transactions"><Transactions /></Layout>} />
                <Route path="/budgets" element={<Layout title="Budgets"><Budgets /></Layout>} />
                <Route path="/reports" element={<Layout title="Reports"><Reports /></Layout>} />
                <Route path="/settings" element={<Layout title="Settings"><Settings /></Layout>} />
                {/* Fallback for any other path if authenticated */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            ) : (
              <Navigate to="/auth" replace />
            )
          }
        />
      </Routes>
    </Router>
  );
};

export default App;
