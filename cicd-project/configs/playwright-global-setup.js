const { execSync } = require('child_process');

module.exports = async () => {
  // Set environment to 'test' and load .env.test
  console.log('Setting environment to test');

  // Run database reset (drop, migrate, seed) for the test database
  console.log('Running migrations for test environment...');
  execSync('node scripts/reset.js', { stdio: 'inherit', env: process.env });
  // Portal tests use real database-backed identities, never URL-only vendor IDs.
  const { randomBytes } = require('node:crypto');
  const pool = require('../src/models/db');
  const { hashPassword } = require('../src/services/password-security');
  const password = 'E2e!' + randomBytes(24).toString('hex');
  process.env.ML_E2E_PORTAL_PASSWORD = password;
  try {
    const hash = await hashPassword(password);
    await pool.query(`INSERT INTO "PersonCredential" ("personId", "passwordHash")
      SELECT "ownerUserId", $1 FROM "Vendor" WHERE "ownerUserId" IS NOT NULL
      ON CONFLICT ("personId") DO UPDATE SET "passwordHash"=EXCLUDED."passwordHash"`, [hash]);
    for (const role of ['admin','staff']) {
      const {rows}=await pool.query(`INSERT INTO "Person" ("email","name","role") VALUES ($1,$2,$3) RETURNING "id"`,[`portal-${role}@example.test`, `Portal ${role}`,role]);
      await pool.query(`INSERT INTO "PersonCredential" ("personId","passwordHash") VALUES ($1,$2)`,[rows[0].id,hash]);
    }
  } finally { await pool.end(); }
};
