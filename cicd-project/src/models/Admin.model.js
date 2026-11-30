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

const singaporeDay = `WITH singapore_day AS (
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
)`;
const todayOrders = `orders."createdAt" >= singapore_day.start_at
    AND orders."createdAt" < singapore_day.end_at`;
const activeOrders = `orders."status" IN ('CONFIRMED', 'PREPARING', 'READY')`;

async function getMetrics() {
  const { rows } = await pool.query(`
    ${singaporeDay}
    SELECT
      (SELECT COUNT(*) FROM "Person")::int AS "totalAccounts",
      (SELECT COUNT(*) FROM "Vendor")::int AS "totalStalls",
      (
        SELECT COUNT(*)
        FROM "Order" AS orders
        CROSS JOIN singapore_day
        WHERE ${todayOrders}
      )::int AS "ordersToday",
      (
        SELECT COUNT(*)
        FROM "Order" AS orders
        WHERE ${activeOrders}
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
      stall."isActive", stall."isOpen", stall."foodCourtId", stall."pickupLocation", stall."description",
      stall."capacityPerSlot"
    FROM "Vendor" AS stall
    JOIN "FoodCourt" AS court ON court."id" = stall."foodCourtId"
    ORDER BY court."name", stall."stallName", stall."id"
  `);
  return rows;
}

async function listFoodCourts() {
  const { rows } = await pool.query('SELECT "id", "name" FROM "FoodCourt" ORDER BY "name", "id"');
  return rows;
}

async function createStall({ stallName, foodCourtId, pickupLocation, description, capacityPerSlot }) {
  const { rows } = await pool.query(
    `INSERT INTO "Vendor"
       ("stallName", "foodCourtId", "pickupLocation", "description", "capacityPerSlot", "isOpen")
     VALUES ($1, $2, $3, $4, $5, FALSE)
     RETURNING "id", "stallName", "isOpen"`,
    [stallName, foodCourtId, pickupLocation, description, capacityPerSlot],
  );
  return rows[0];
}

async function updateStallStatus(id, isActive) {
  const { rows } = await pool.query(
    `UPDATE "Vendor"
     SET "isActive" = $2,
         "isOpen" = CASE WHEN $2 AND "isActive" THEN "isOpen" ELSE FALSE END,
         "statusUpdatedAt" = CASE
           WHEN "isActive" <> $2 OR (NOT $2 AND "isOpen") THEN NOW()
           ELSE "statusUpdatedAt" END
     WHERE "id" = $1
     RETURNING "id", "isActive", "isOpen"`,
    [id, isActive],
  );
  return rows[0];
}

async function updateStall(id, { stallName, foodCourtId, pickupLocation, description, isOpen, capacityPerSlot }) {
  const { rows } = await pool.query(
    `UPDATE "Vendor"
     SET "stallName" = $2, "foodCourtId" = $3, "pickupLocation" = $4,
         "description" = $5, "isOpen" = COALESCE($6::boolean, "isOpen"),
         "capacityPerSlot" = COALESCE($7, "capacityPerSlot"),
         "statusUpdatedAt" = CASE WHEN $6::boolean IS NOT NULL AND $6 <> "isOpen"
           THEN NOW() ELSE "statusUpdatedAt" END
     WHERE "id" = $1 AND ($6 IS DISTINCT FROM TRUE OR "isActive")
     RETURNING "id"`,
    [id, stallName, foodCourtId, pickupLocation, description, isOpen ?? null, capacityPerSlot ?? null],
  );
  if (rows.length) return { outcome: 'saved', stall: rows[0] };
  const { rowCount } = await pool.query('SELECT 1 FROM "Vendor" WHERE "id" = $1', [id]);
  return { outcome: rowCount ? 'inactive' : 'missing' };
}

async function listMetricRecords(metric) {
  const orderColumns = `orders."orderNumber", stall."stallName", orders."status", orders."createdAt"`;
  const orderSource = `FROM "Order" AS orders
    JOIN "Vendor" AS stall ON stall."id" = orders."vendorId"`;
  const orderSort = `ORDER BY orders."createdAt" DESC, orders."id" DESC`;
  const queries = {
    accounts: `SELECT "name", "role", "isActive" FROM "Person" ORDER BY "name", "id"`,
    stalls: `SELECT stall."stallName", court."name" AS "foodCourtName", stall."isActive", stall."isOpen"
      FROM "Vendor" AS stall JOIN "FoodCourt" AS court ON court."id" = stall."foodCourtId"
      ORDER BY stall."stallName", stall."id"`,
    today: `${singaporeDay} SELECT ${orderColumns} ${orderSource}
      CROSS JOIN singapore_day WHERE ${todayOrders} ${orderSort}`,
    active: `SELECT ${orderColumns} ${orderSource} WHERE ${activeOrders} ${orderSort}`,
  };
  const { rows } = await pool.query(queries[metric]);
  return rows;
}

async function updateAccounts(changes) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const { id, role, isActive } of changes) {
      const { rowCount } = await client.query(
        `UPDATE "Person" SET "role" = COALESCE($2, "role"),
           "isActive" = COALESCE($3, "isActive") WHERE "id" = $1`,
        [id, role ?? null, isActive ?? null],
      );
      if (!rowCount) {
        await client.query('ROLLBACK');
        return false;
      }
    }
    await client.query('COMMIT');
    return true;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function listStallAlerts() {
  const { rows } = await pool.query(`
    SELECT stall."id", stall."stallName", court."name" AS "foodCourtName", issue.code
    FROM "Vendor" AS stall
    JOIN "FoodCourt" AS court ON court."id" = stall."foodCourtId"
    CROSS JOIN LATERAL (
      SELECT 'unassigned' AS code WHERE stall."ownerUserId" IS NULL
      UNION ALL
      SELECT 'no_available_items'
      WHERE stall."isOpen" AND NOT EXISTS (
        SELECT 1 FROM "MenuItem" AS item
        WHERE item."vendorId" = stall."id" AND item."isAvailable"
      )
    ) AS issue
    WHERE stall."isActive"
    ORDER BY court."name", stall."stallName", stall."id", issue.code
  `);
  return rows;
}

async function deleteStall(id) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: [stall] } = await client.query(
      'SELECT "isActive", "ownerUserId" FROM "Vendor" WHERE "id" = $1 FOR UPDATE',
      [id],
    );
    let outcome;
    if (!stall) {
      outcome = 'missing';
    } else if (stall.isActive) {
      outcome = 'active';
    } else if (stall.ownerUserId !== null) {
      outcome = 'assigned';
    } else {
      // Guard against cascades. Restrictive foreign keys protect orders and pickup windows.
      const { rowCount } = await client.query(
        `DELETE FROM "Vendor" WHERE "id" = $1
           AND NOT EXISTS (SELECT 1 FROM "VendorLogo" WHERE "vendorId" = $1)
           AND NOT EXISTS (SELECT 1 FROM "StoreClosure" WHERE "vendorId" = $1)
           AND NOT EXISTS (SELECT 1 FROM "MenuItem" WHERE "vendorId" = $1)
           AND NOT EXISTS (SELECT 1 FROM "MenuBanner" WHERE "vendorId" = $1)
           AND NOT EXISTS (SELECT 1 FROM "Cart" WHERE "vendorId" = $1)
           AND NOT EXISTS (SELECT 1 FROM "VendorSettings" WHERE "vendorId" = $1)
           AND NOT EXISTS (SELECT 1 FROM "VendorNotification" WHERE "vendorId" = $1)`,
        [id],
      );
      outcome = rowCount ? 'deleted' : 'in-use';
    }
    await client.query('COMMIT');
    return outcome;
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23503') return 'in-use';
    throw error;
  } finally {
    client.release();
  }
}

module.exports = { deleteStall, updateStallStatus, createStall, listStallAlerts, updateAccounts, listMetricRecords, listFoodCourts, updateStall, listStalls, listUnownedStalls, assignStall, getMetrics, listAccounts, updateAccountStatus, updateAccountRole };
