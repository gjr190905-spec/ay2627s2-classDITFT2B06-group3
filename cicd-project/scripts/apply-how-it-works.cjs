// Additive schema installation; never resets or deletes user data.
const fs = require('node:fs');
const path = require('node:path');
const { Pool } = require('pg');
(async () => {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect().catch(async error => { await pool.end(); throw error; });
  try {
    await client.query('BEGIN');
    await client.query("SET LOCAL search_path=public,pg_catalog; SET LOCAL lock_timeout='5s'");
    await client.query('SELECT pg_advisory_xact_lock(20261130, 1)');
    await client.query(fs.readFileSync(path.join(__dirname, '../src/database/migrations/20261130_how_it_works.sql'), 'utf8'));
    await client.query('COMMIT');
    console.log('How It Works guide ready (no reset performed).');
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); await pool.end(); }
})().catch(error => { console.error('Guide migration:', error.message); process.exitCode = 1; });
