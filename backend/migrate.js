const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

// Database connection string
const connectionString = 'postgresql://postgres:postgres@localhost:5433/generated_db';

// Path to the SQL schema file
const schemaFilePath = path.join(__dirname, '../database/schema.sql');

async function migrate() {
    const client = new Client({
        connectionString: connectionString,
    });

    try {
        console.log('Attempting to connect to the database...');
        await client.connect();
        console.log('Successfully connected to the database.');

        console.log(`Reading SQL schema from: ${schemaFilePath}`);
        const schemaSql = fs.readFileSync(schemaFilePath, 'utf8');
        console.log('SQL schema file read successfully.');

        console.log('Executing SQL schema...');
        await client.query(schemaSql);
        console.log('SQL schema executed successfully. Database migrated!');

    } catch (err) {
        console.error('Error during database migration:', err);
        // Provide more specific error details if available
        if (err.code) {
            console.error(`PostgreSQL Error Code: ${err.code}`);
        }
        if (err.detail) {
            console.error(`PostgreSQL Error Detail: ${err.detail}`);
        }
        process.exit(1); // Exit with a non-zero code to indicate failure
    } finally {
        await client.end();
        console.log('Database connection closed.');
    }
}

// Execute the migration function
migrate();

/*
To run this migration script, you would typically add a script to your package.json:

In your package.json:
{
  "name": "your-app",
  "version": "1.0.0",
  "description": "",
  "main": "index.js",
  "scripts": {
    "start": "node index.js",
    "migrate": "node backend/migrate.js" // Add this line
  },
  "keywords": [],
  "author": "",
  "license": "ISC",
  "dependencies": {
    "pg": "^8.x.x" // Ensure pg is installed
  }
}

Then, you can run it from your terminal:
npm run migrate
*/
