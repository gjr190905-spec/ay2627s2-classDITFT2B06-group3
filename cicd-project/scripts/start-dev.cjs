const fs = require('node:fs');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { parseEnv } = require('node:util');
const { ensureDevJwt } = require('./ensure-dev-jwt.cjs');
const root = path.resolve(__dirname, '..');
try {
  const envFile = path.join(root, '.env.dev');
  const secret = ensureDevJwt(envFile);
  const config = parseEnv(fs.readFileSync(envFile, 'utf8'));
  const env = { ...config, ...process.env, JWT_SECRET: secret };
  if (!env.DATABASE_URL) throw new Error('Set DATABASE_URL in .env.dev first.');
  const url = new URL(env.DATABASE_URL);
  const local = ['postgres:', 'postgresql:'].includes(url.protocol) &&
    ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  const demoAllowed = local && (!env.NODE_ENV || env.NODE_ENV === 'development') &&
    env.MAKAN_DEMO_ACCOUNTS !== 'off';
  if (local && (!env.NODE_ENV || env.NODE_ENV === 'development')) {
    const guideMigration = spawnSync(process.execPath, [path.join(root, 'scripts', 'apply-how-it-works.cjs')], {
      cwd: root, stdio: 'inherit', env,
    });
    if (guideMigration.error) throw guideMigration.error;
    if (guideMigration.status !== 0) throw new Error('Guide migration failed. No server started.');
  }
  if (demoAllowed) {
    // Verify and seed actual PostgreSQL accounts before opening the HTTP listener.
    // Never reset the schema, replace passwords or transfer an existing stall owner.
    const seeded = spawnSync(process.execPath, [path.join(root, 'scripts', 'seed-demo-accounts.cjs')], {
      cwd: root, stdio: 'inherit', env,
    });
    if (seeded.error) throw seeded.error;
    if (seeded.status !== 0) {
      throw new Error('Demo account setup failed. Check the seeder output above. No server started.');
    }
  } else {
    console.log('Automatic demo accounts skipped (non-local database, non-development mode or explicit opt-out).');
  }
  // Explicitly pass the validated secret into nodemon AND its server child.
  const child = spawn(process.execPath, [require.resolve('nodemon/bin/nodemon.js'), '--env-file=.env.dev', 'src/server.js'], {
    cwd: root, stdio: 'inherit', env,
  });
  child.on('error', error => { console.error(error.message); process.exitCode = 1; });
  child.on('exit', code => { process.exitCode = code || 0; });
} catch (error) { console.error(`Development setup: ${error.message}`); process.exitCode = 1; }
