// Development only: never generate a production signing secret.
const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { parseEnv } = require('node:util');

function ensureDevJwt(file, env = process.env) {
  if (env.NODE_ENV === 'production') throw new Error('Use a separately configured production secret.');
  if (!fs.existsSync(file)) throw new Error('Create .env.dev with your local DATABASE_URL first.');
  const original = fs.readFileSync(file, 'utf8');
  const config = parseEnv(original);
  if (config.NODE_ENV === 'production') throw new Error('Do not run the development launcher in production.');
  const valid = value => typeof value === 'string' && value.trim().length >= 32;
  if (valid(env.JWT_SECRET)) return env.JWT_SECRET;
  if (valid(config.JWT_SECRET)) return config.JWT_SECRET;
  if ((env.JWT_SECRET || '').trim() || (config.JWT_SECRET || '').trim()) {
    throw new Error('A JWT_SECRET is configured but is shorter than 32 characters. Remove the invalid entry and retry.');
  }
  const secret = randomBytes(32).toString('hex');
  const eol = original.includes('\r\n') ? '\r\n' : '\n';
  // Append an effective definition; preserve other env variables and comments.
  const updated = original + (original && !original.endsWith('\n') ? eol : '') + `JWT_SECRET=${secret}${eol}`;
  if (parseEnv(updated).JWT_SECRET !== secret) throw new Error('Could not safely configure JWT_SECRET.');
  fs.writeFileSync(file, updated, { encoding: 'utf8', mode: 0o600 });
  console.log('Generated a local JWT secret in .env.dev (not displayed).');
  return secret;
}
module.exports = { ensureDevJwt };
if (require.main === module) {
  try { ensureDevJwt(path.resolve(__dirname, '..', '.env.dev')); }
  catch (error) { console.error(`Development setup: ${error.message}`); process.exitCode = 1; }
}
