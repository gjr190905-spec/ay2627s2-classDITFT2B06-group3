// Explicit opt-in for local development/demo databases only. Never invoke on production.
const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('dotenv');
const { Client } = require('pg');
const { hashPassword, verifyPassword } = require('../src/services/password-security');

const demoDomain = '@demo.makanliao.test';
const accounts = [
  ['Our Sweet Toast', 'vendor6', 'DemoPass!2026'],
  ['Canopy Greens', 'stall17', 'DemoPass!2026'],
  ['Foodgonomy', 'foodgonomy', 'Foodgonomy@2026'],
  ['Japanese Food', 'stall19', 'DemoPass!2026'],
  ['Western Food', 'stall20', 'DemoPass!2026'],
  ['Hello Handmade Noodles', 'stall21', 'DemoPass!2026'],
].map(([stall, local, password]) => ({ stall, email: local + demoDomain, name: `${stall} Demo Vendor`, role: 'vendor', password }));
accounts.push(
  { email: 'admin.fc6' + demoDomain, name: 'Demo Administrator', role: 'admin', password: 'MakanAdmin!2026' },
  { email: 'student.fc6' + demoDomain, name: 'Demo Student', role: 'customer', password: 'MakanStudent!2026' },
);

function localConfig() {
  const config = parse(fs.readFileSync(path.resolve(__dirname, '..', '.env.dev')));
  if (process.env.NODE_ENV === 'production' || config.NODE_ENV === 'production') throw new Error('Production is forbidden.');
  if (!config.DATABASE_URL) throw new Error('Set DATABASE_URL in .env.dev first.');
  if (process.env.DATABASE_URL && process.env.DATABASE_URL !== config.DATABASE_URL) throw new Error('Conflicting DATABASE_URL environment override. Resolve it before seeding.');
  const url = new URL(config.DATABASE_URL);
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) throw new Error('Only local PostgreSQL databases are permitted.');
  if (!url.pathname || url.pathname === '/' || /(?:prod|production)/i.test(decodeURIComponent(url.pathname))) throw new Error('Select a named local development database, not production.');
  return config.DATABASE_URL;
}

async function seedAccount(db, account) {
  const { email, name, role, password, stall } = account;
  await db.query('BEGIN');
  try {
    // Serialise concurrent runs of this demo seeder without locking unrelated app writes.
    await db.query('SELECT pg_advisory_xact_lock(730026, 6)');
    let target = null;
    if (stall) {
      const result = await db.query(`SELECT v."id", v."ownerUserId" FROM "Vendor" v
        JOIN "FoodCourt" f ON f."id" = v."foodCourtId"
        WHERE lower(btrim(v."stallName")) = lower($1) AND lower(btrim(f."name")) = 'food court 6'
        AND v."isActive" = true FOR UPDATE OF v`, [stall]);
      if (result.rows.length !== 1) throw new Error('Expected exactly one active FC6 stall. Seed the base catalogue first.');
      target = result.rows[0];
    }
    const found = await db.query(`SELECT "id", "role", "isActive" FROM "Person" WHERE lower("email")=lower($1) FOR UPDATE`, [email]);
    if (found.rows.length > 1) throw new Error('Duplicate email; refusing to change accounts.');
    let id;
    const existing = found.rows[0];
    if (target && target.ownerUserId !== null && (!existing || Number(target.ownerUserId) !== Number(existing.id))) {
      throw new Error('Stall already has a different owner; no ownership or credentials changed.');
    }
    if (existing) {
      if (existing.role !== role || !existing.isActive) throw new Error('Existing account has a different role or is inactive.');
      id = existing.id;
      const creds = await db.query('SELECT "passwordHash" FROM "PersonCredential" WHERE "personId"=$1 FOR UPDATE', [id]);
      if (creds.rows.length && !(await verifyPassword(password, creds.rows[0].passwordHash))) throw new Error('Existing password differs; refusing to overwrite it.');
      if (!creds.rows.length) await db.query('INSERT INTO "PersonCredential" ("personId","passwordHash") VALUES ($1,$2)', [id, await hashPassword(password)]);
    } else {
      const inserted = await db.query(`INSERT INTO "Person" ("email","name","role","isActive") VALUES ($1,$2,$3,true) RETURNING "id"`, [email,name,role]);
      id = inserted.rows[0].id;
      await db.query('INSERT INTO "PersonCredential" ("personId","passwordHash") VALUES ($1,$2)', [id,await hashPassword(password)]);
    }
    const owned = await db.query('SELECT "id" FROM "Vendor" WHERE "ownerUserId"=$1 FOR UPDATE', [id]);
    if (owned.rows.some(row => !target || Number(row.id) !== Number(target.id))) throw new Error('Account already owns a different stall.');
    if (target && target.ownerUserId === null) {
      const linked = await db.query('UPDATE "Vendor" SET "ownerUserId"=$1 WHERE "id"=$2 AND "ownerUserId" IS NULL', [id,target.id]);
      if (linked.rowCount !== 1) throw new Error('Stall ownership changed concurrently.');
    }
    // Verify the same compatibility view used by Account.model.js and password verification.
    const check = await db.query('SELECT id, role, stall_id, is_active, password_hash FROM users WHERE lower(email)=lower($1)', [email]);
    const user = check.rows[0];
    if (check.rows.length !== 1 || Number(user.id) !== Number(id) || user.role !== role || user.is_active !== 1 || (target ? Number(user.stall_id) !== Number(target.id) : user.stall_id !== null) || !(await verifyPassword(password,user.password_hash))) throw new Error('Login-view verification failed.');
    await db.query('COMMIT');
    return { email, role, stall: stall || '-', stallId: target?.id ?? '-', status: 'READY' };
  } catch (error) {
    await db.query('ROLLBACK');
    return { email, role, stall: stall || '-', status: 'BLOCKED', reason: error.message };
  }
}

async function main() {
  const db = new Client({ connectionString: localConfig() });
  await db.connect();
  try {
    const results = [];
    for (const account of accounts) results.push(await seedAccount(db, account));
    console.table(results);
    const ready = results.filter(r => r.status === 'READY').length;
    console.log(`${ready}/${accounts.length} demo accounts verified in the authentication database. No reset performed.`);
    if (ready !== accounts.length) process.exitCode = 1;
  } finally { await db.end(); }
}
main().catch(error => { console.error('Demo seed stopped:', error.message); process.exitCode = 1; });
