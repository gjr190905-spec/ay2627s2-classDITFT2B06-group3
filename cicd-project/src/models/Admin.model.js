const pool = require('./db');

async function listAccounts() {
  const { rows } = await pool.query(`
    SELECT "id", "name", "role", "isActive"
    FROM "Person"
    ORDER BY "name", "id"
  `);
  return rows;
}

module.exports = { listAccounts };
