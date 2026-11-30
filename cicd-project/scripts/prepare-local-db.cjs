// Local development only. Never drop/reset a populated database.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { Pool } = require('pg');
const root = path.resolve(__dirname, '..');
async function main() {
  const url = new URL(process.env.DATABASE_URL);
  if (!['postgres:', 'postgresql:'].includes(url.protocol) ||
      !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      !url.pathname || url.pathname === '/' || /(?:prod|production)/i.test(decodeURIComponent(url.pathname)) ||
      (process.env.NODE_ENV && process.env.NODE_ENV !== 'development')) {
    throw new Error('Automatic setup is limited to named local development databases.');
  }
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();
  try {
    await client.query('SELECT pg_advisory_lock(20261201, 1)');
    const { rows } = await client.query(`SELECT relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND c.relkind IN ('r','p','v','m','f')`);
    const names = new Set(rows.map(r => r.relname));
    const base = ['Person','PersonCredential','Vendor','FoodCourt','Order','MenuItem','PickupWindow'];
    const fresh = names.size === 0 || (names.size === 1 && names.has('how_it_works_content'));
    if (fresh) {
      // schema.sql contains DROP IF EXISTS statements. Run only when no base tables
      // or other application relations exist; preserve the standalone guide if present.
      const { rows: objects } = await client.query(`SELECT proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public'`);
      if (objects.length) throw new Error('Existing public functions detected; refusing automatic initialization.');
      console.log('Empty local application database detected; installing base schema.');
      await client.query(fs.readFileSync(path.join(root, 'schema.sql'), 'utf8'));
    } else if (!base.every(name => names.has(name))) {
      throw new Error('Partial or incompatible database detected. Use a new empty local database; existing data was not reset.');
    }
    await require('./apply-feature-migrations.cjs')(pool);
    if (fresh) {
      const seeded = spawnSync(process.execPath, [path.join(root, 'scripts', 'seed.js')], { cwd: root, env: process.env, stdio: 'inherit' });
      if (seeded.error) throw seeded.error;
      if (seeded.status !== 0) throw new Error('Base seed failed; inspect the output. No automatic reset will be attempted.');
    }
    console.log('Local schema ready (no database reset performed).');
  } finally { client.release(); await pool.end(); }
}
main().catch(e => { console.error('Local database setup:', e.message); process.exitCode = 1; });
