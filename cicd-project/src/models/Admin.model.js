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

async function assignStall(accountId, stallId) {
  const { rows } = await pool.query(
    `WITH vendor_account AS (
       SELECT "id" FROM "Person"
       WHERE "id" = $1 AND "role" = 'vendor'
       FOR UPDATE
     )
     UPDATE "Vendor" AS stall
     SET "ownerUserId" = vendor_account."id"
     FROM vendor_account
     WHERE stall."id" = $2
       AND (stall."ownerUserId" IS NULL OR stall."ownerUserId" = vendor_account."id")
     RETURNING stall."id", stall."stallName", stall."ownerUserId"`,
    [accountId, stallId],
  );
  return rows[0];
}

async function listUnownedStalls() {
  const { rows } = await pool.query(`
    SELECT "id", "stallName"
    FROM "Vendor"
    WHERE "ownerUserId" IS NULL
    ORDER BY "stallName", "id"
  `);
  return rows;
}

async function listStalls() {
  const { rows } = await pool.query(`
    SELECT stall."id", stall."stallName", court."name" AS "foodCourtName",
      stall."isActive", stall."isOpen",
      (
        SELECT slot."maxOrders"
        FROM "PickupWindow" AS slot
        WHERE slot."stallId" = stall."id"
          AND slot."isActive" AND slot."endTime" > NOW()
        ORDER BY slot."startTime", slot."id"
        LIMIT 1
      ) AS "nextSlotCapacity"
    FROM "Vendor" AS stall
    JOIN "FoodCourt" AS court ON court."id" = stall."foodCourtId"
    ORDER BY court."name", stall."stallName", stall."id"
  `);
  return rows;
}

module.exports = { listStalls, listUnownedStalls, assignStall, getMetrics, listAccounts, updateAccountStatus, updateAccountRole };
