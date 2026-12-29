import pg from 'pg';

const { Pool } = pg;

let pool = null;

// Lazily create a single shared Postgres connection pool
export function getPool() {
  if (!pool) {
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL is not set');
    }
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DATABASE_URL.includes('localhost')
        ? false
        : { rejectUnauthorized: false }
    });
  }
  return pool;
}

// Convenience helper for single queries outside a transaction
export async function query(text, params = []) {
  return getPool().query(text, params);
}

// Run a function inside a Postgres transaction (BEGIN / COMMIT / ROLLBACK)
export async function withTransaction(fn, poolOverride = null) {
  const activePool = poolOverride || getPool();
  const client = await activePool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Cleanly close pool (used by CLI scripts and tests)
export async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
