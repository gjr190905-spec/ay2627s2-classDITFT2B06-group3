const pool = require('./db');

async function listAccounts() {
  const { rows } = await pool.query(`
    SELECT account."id", account."name", account."role", account."isActive",
      ARRAY(
        SELECT stall."stallName"
        FROM "Vendor" AS stall
        WHERE stall."ownerUserId" = account."id"
        ORDER BY stall."stallName", stall."id"
      ) AS "assignedStalls"
    FROM "Person" AS account
    ORDER BY account."name", account."id"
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

async function updateAccountRole(id, role) {
  const { rows } = await pool.query(
    `UPDATE "Person"
     SET "role" = $2
     WHERE "id" = $1
     RETURNING "id", "name", "role", "isActive"`,
    [id, role],
  );
  return rows[0];
}

async function getMetrics() {
  const { rows } = await pool.query(`
    WITH singapore_day AS (
      SELECT
        date_trunc(
          'day',
          NOW() AT TIME ZONE 'Asia/Singapore'
        ) AT TIME ZONE 'Asia/Singapore' AS start_at,
        (
          date_trunc(
            'day',
            NOW() AT TIME ZONE 'Asia/Singapore'
          ) + INTERVAL '1 day'
        ) AT TIME ZONE 'Asia/Singapore' AS end_at
    )
    SELECT
      (SELECT COUNT(*) FROM "Person")::int AS "totalAccounts",
      (SELECT COUNT(*) FROM "Vendor")::int AS "totalStalls",
      (
        SELECT COUNT(*)
        FROM "Order" AS orders
        CROSS JOIN singapore_day
        WHERE orders."createdAt" >= singapore_day.start_at
          AND orders."createdAt" < singapore_day.end_at
      )::int AS "ordersToday",
      (
        SELECT COUNT(*)
        FROM "Order"
        WHERE "status" IN ('CONFIRMED', 'PREPARING', 'READY')
      )::int AS "activeOrders"
  `);
  return rows[0];
}

module.exports = { getMetrics, listAccounts, updateAccountStatus, updateAccountRole };
