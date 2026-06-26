import React from 'react';
import { Link } from 'react-router-dom';

const Header = ({ title }) => {
  return (
    <header className="bg-white shadow-sm p-4 flex justify-between items-center">
      <h1 className="text-2xl font-bold text-text">{title}</h1>
      <div className="flex items-center space-x-4">
        {/* Placeholder for user menu/notifications */}
        <button className="text-text-light hover:text-primary">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
          </svg>
        </button>
        <Link to="/auth" className="flex items-center space-x-2 text-text hover:text-primary">
          <img
            className="h-8 w-8 rounded-full object-cover"
            src="https://api.dicebear.com/7.x/initials/svg?seed=JD" // Placeholder avatar
            alt="User Avatar"
          />
          <span className="font-medium hidden md:block">John Doe</span>
        </Link>
      </div>
    </header>
  );
};

export default Header;
