const pool = require('./db');

async function listAccounts() {
  const { rows } = await pool.query(`
    SELECT "id", "name", "role", "isActive"
    FROM "Person"
    ORDER BY "name", "id"
  `);
  return rows;
}

async function updateAccountStatus(id, isActive) {
  const { rows } = await pool.query(
    `UPDATE "Person"
     SET "isActive" = $2
     WHERE "id" = $1
     RETURNING "id", "name", "role", "isActive"`,
    [id, isActive],
  );
  return rows[0];
}

module.exports = { listAccounts, updateAccountStatus };
