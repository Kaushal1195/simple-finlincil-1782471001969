const { Pool } = require('pg');

// Database connection string from environment variables
// Fallback to the specified connection string if not set
const connectionString = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5433/generated_db';

const pool = new Pool({
  connectionString: connectionString,
});

// Test the database connection
pool.connect()
  .then(client => {
    console.log('Connected to PostgreSQL database!');
    client.release();
  })
  .catch(err => {
    console.error('Error connecting to PostgreSQL database:', err.message);
    process.exit(1); // Exit the process if unable to connect to DB
  });

module.exports = pool;
