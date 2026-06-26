-- Create UUID extension if not exists
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Drop tables if they exist (for development/testing purposes)
DROP TABLE IF EXISTS notifications CASCADE;
DROP TABLE IF EXISTS budgets CASCADE;
DROP TABLE IF EXISTS transactions CASCADE;
DROP TABLE IF EXISTS categories CASCADE;
DROP TABLE IF EXISTS accounts CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS transaction_types CASCADE;
DROP TABLE IF EXISTS account_types CASCADE;
DROP TABLE IF EXISTS budget_periods CASCADE;
DROP TABLE IF EXISTS notification_types CASCADE;

-- Create core lookup tables first
CREATE TABLE transaction_types (
    id SERIAL PRIMARY KEY,
    type_name VARCHAR(50) UNIQUE NOT NULL
);

CREATE TABLE account_types (
    id SERIAL PRIMARY KEY,
    type_name VARCHAR(50) UNIQUE NOT NULL
);

CREATE TABLE budget_periods (
    id SERIAL PRIMARY KEY,
    period_name VARCHAR(50) UNIQUE NOT NULL
);

CREATE TABLE notification_types (
    id SERIAL PRIMARY KEY,
    type_name VARCHAR(100) UNIQUE NOT NULL
);

-- Users Table
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Accounts Table
CREATE TABLE accounts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    account_type_id INTEGER NOT NULL REFERENCES account_types(id) ON DELETE RESTRICT,
    name VARCHAR(255) NOT NULL,
    initial_balance NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
    current_balance NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (user_id, name) -- User cannot have two accounts with the same name
);

-- Categories Table
CREATE TABLE categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE, -- Can be NULL for system-defined categories
    transaction_type_id INTEGER NOT NULL REFERENCES transaction_types(id) ON DELETE RESTRICT,
    name VARCHAR(255) NOT NULL,
    is_system_defined BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    -- Unique constraint for user-defined categories, or system-defined categories
    CONSTRAINT unique_user_category UNIQUE (user_id, name) WHERE (user_id IS NOT NULL),
    CONSTRAINT unique_system_category UNIQUE (name) WHERE (is_system_defined = TRUE)
);

-- Transactions Table
CREATE TABLE transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
    category_id UUID NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    transaction_type_id INTEGER NOT NULL REFERENCES transaction_types(id) ON DELETE RESTRICT, -- Redundant but useful for quick filtering
    amount NUMERIC(15, 2) NOT NULL,
    description TEXT,
    transaction_date DATE NOT NULL,
    is_reconciled BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Budgets Table
CREATE TABLE budgets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    budget_amount NUMERIC(15, 2) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    budget_period_id INTEGER NOT NULL REFERENCES budget_periods(id) ON DELETE RESTRICT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    -- Ensure no overlapping budgets for the same category and user
    EXCLUDE USING gist (category_id WITH =, user_id WITH =, daterange(start_date, end_date, '[]') WITH &&)
);

-- Notifications Table
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    notification_type_id INTEGER NOT NULL REFERENCES notification_types(id) ON DELETE RESTRICT,
    message TEXT NOT NULL,
    scheduled_at TIMESTAMP WITH TIME ZONE NOT NULL,
    sent_at TIMESTAMP WITH TIME ZONE,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    related_entity_type VARCHAR(50), -- e.g., 'transaction', 'budget', 'account'
    related_entity_id UUID,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for performance
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_accounts_user_id ON accounts(user_id);
CREATE INDEX idx_categories_user_id ON categories(user_id);
CREATE INDEX idx_transactions_user_id ON transactions(user_id);
CREATE INDEX idx_transactions_account_id ON transactions(account_id);
CREATE INDEX idx_transactions_category_id ON transactions(category_id);
CREATE INDEX idx_transactions_date ON transactions(transaction_date);
CREATE INDEX idx_budgets_user_id ON budgets(user_id);
CREATE INDEX idx_budgets_category_id ON budgets(category_id);
CREATE INDEX idx_notifications_user_id ON notifications(user_id);
CREATE INDEX idx_notifications_scheduled_at ON notifications(scheduled_at);

-- Initial data for lookup tables
INSERT INTO transaction_types (type_name) VALUES
('Income'),
('Expense'),
('Transfer');

INSERT INTO account_types (type_name) VALUES
('Checking'),
('Savings'),
('Credit Card'),
('Investment'),
('Cash');

INSERT INTO budget_periods (period_name) VALUES
('Daily'),
('Weekly'),
('Bi-Weekly'),
('Monthly'),
('Quarterly'),
('Annually');

INSERT INTO notification_types (type_name) VALUES
('Transaction Alert'),
('Budget Overrun'),
('Low Balance'),
('Bill Reminder'),
('System Message');

-- System-defined categories (user_id is NULL)
INSERT INTO categories (user_id, transaction_type_id, name, is_system_defined) VALUES
(NULL, (SELECT id FROM transaction_types WHERE type_name = 'Income'), 'Salary', TRUE),
(NULL, (SELECT id FROM transaction_types WHERE type_name = 'Income'), 'Freelance', TRUE),
(NULL, (SELECT id FROM transaction_types WHERE type_name = 'Income'), 'Investments', TRUE),
(NULL, (SELECT id FROM transaction_types WHERE type_name = 'Expense'), 'Food', TRUE),
(NULL, (SELECT id FROM transaction_types WHERE type_name = 'Expense'), 'Utilities', TRUE),
(NULL, (SELECT id FROM transaction_types WHERE type_name = 'Expense'), 'Rent/Mortgage', TRUE),
(NULL, (SELECT id FROM transaction_types WHERE type_name = 'Expense'), 'Transport', TRUE),
(NULL, (SELECT id FROM transaction_types WHERE type_name = 'Expense'), 'Entertainment', TRUE),
(NULL, (SELECT id FROM transaction_types WHERE type_name = 'Expense'), 'Shopping', TRUE),
(NULL, (SELECT id FROM transaction_types WHERE type_name = 'Expense'), 'Health', TRUE),
(NULL, (SELECT id FROM transaction_types WHERE type_name = 'Expense'), 'Education', TRUE),
(NULL, (SELECT id FROM transaction_types WHERE type_name = 'Expense'), 'Insurance', TRUE),
(NULL, (SELECT id FROM transaction_types WHERE type_name = 'Expense'), 'Debt Payments', TRUE),
(NULL, (SELECT id FROM transaction_types WHERE type_name = 'Expense'), 'Other Expenses', TRUE),
(NULL, (SELECT id FROM transaction_types WHERE type_name = 'Transfer'), 'Account Transfer', TRUE);
