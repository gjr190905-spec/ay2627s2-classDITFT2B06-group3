// Local development only. Production secrets must be configured on the host.
const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { parseEnv } = require('node:util');

const file = path.resolve(__dirname, '..', '.env.dev');

function ensureDevJwt() {
  if (!fs.existsSync(file)) {
    throw new Error('Create .env.dev with your development DATABASE_URL first.');
  }
  const original = fs.readFileSync(file, 'utf8');
  const config = parseEnv(original);
  const inherited = process.env.JWT_SECRET;
  if (inherited !== undefined) {
    if (inherited.length < 32) {
      throw new Error('The inherited JWT_SECRET is too short. Remove or correct that environment variable.');
    }
    return;
  }
  if (config.JWT_SECRET && config.JWT_SECRET.length >= 32) return;
  if (config.JWT_SECRET) {
    throw new Error('Existing JWT_SECRET is too short. Correct it explicitly to avoid silently invalidating sessions.');
  }
  const secret = randomBytes(32).toString('hex');
  const eol = original.includes('\r\n') ? '\r\n' : '\n';
  let updated;
  if (Object.prototype.hasOwnProperty.call(config, 'JWT_SECRET')) {
    // Replace only ordinary blank definitions; do not guess at complex env syntax.
    const blank = /^([ \t]*(?:export[ \t]+)?JWT_SECRET[ \t]*=[ \t]*)(?:""|'')?[ \t]*(?:#[^\r\n]*)?(?=\r?$)/gm;
    updated = original.replace(blank, `JWT_SECRET=${secret}`);
    if (parseEnv(updated).JWT_SECRET !== secret) {
      throw new Error('Could not safely replace the empty JWT_SECRET entry in .env.dev.');
    }
  } else {
    updated = original + (original && !original.endsWith('\n') ? eol : '') + `JWT_SECRET=${secret}${eol}`;
  }
  fs.writeFileSync(file, updated, 'utf8');
  console.log('Generated a local JWT secret in .env.dev (not displayed).');
}

try {
  ensureDevJwt();
} catch (error) {
  console.error(`Development setup: ${error.message}`);
  process.exitCode = 1;
}
