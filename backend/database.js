const { Pool } = require('pg');
require('dotenv').config({ path: '../.env' });

// Database configuration
const dbConfig = {
  host: process.env.DATABASE_HOST || 'localhost',
  port: process.env.DATABASE_PORT || 5432,
  database: process.env.DATABASE_NAME || 'arcfi',
  user: process.env.DATABASE_USER || 'arcfi_user',
  password: process.env.DATABASE_PASSWORD || 'arcfi_pass_2024',
  max: parseInt(process.env.DATABASE_MAX_CONNECTIONS) || 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
};

// Create connection pool
const pool = new Pool(dbConfig);

// Error handling
pool.on('error', (err, client) => {
  console.error('❌ Unexpected database error:', err);
  process.exit(-1);
});

pool.on('connect', (client) => {
  console.log('✅ Connected to PostgreSQL database');
});

// Test connection
async function testConnection() {
  try {
    const client = await pool.connect();
    console.log('✅ Database connected successfully');
    await client.query('SELECT NOW()');
    console.log('✅ Database query test passed');
    client.release();
    return true;
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    return false;
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('🛑 Closing database connections...');
  await pool.end();
  console.log('✅ Database connections closed');
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('🛑 Closing database connections...');
  await pool.end();
  console.log('✅ Database connections closed');
  process.exit(0);
});

// Query helpers
const query = async (text, params) => {
  const start = Date.now();
  try {
    const res = await pool.query(text, params);
    const duration = Date.now() - start;
    console.log('🔍 Executed query:', text, 'in', duration, 'ms');
    return res;
  } catch (error) {
    console.error('❌ Query error:', error, text, params);
    throw error;
  }
};

const getClient = () => pool.connect();

module.exports = {
  pool,
  query,
  getClient,
  testConnection
};
