const path = require('node:path');
const { spawn } = require('node:child_process');
const { ensureDevJwt } = require('./ensure-dev-jwt.cjs');
const root = path.resolve(__dirname, '..');
try {
  const secret = ensureDevJwt(path.join(root, '.env.dev'));
  // Explicitly pass the validated secret into nodemon AND its server child.
  const child = spawn(process.execPath, [require.resolve('nodemon/bin/nodemon.js'), '--env-file=.env.dev', 'src/server.js'], {
    cwd: root, stdio: 'inherit', env: { ...process.env, JWT_SECRET: secret },
  });
  child.on('error', error => { console.error(error.message); process.exitCode = 1; });
  child.on('exit', code => { process.exitCode = code || 0; });
} catch (error) { console.error(`Development setup: ${error.message}`); process.exitCode = 1; }
