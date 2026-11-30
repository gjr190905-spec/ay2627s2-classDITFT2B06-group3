const pool = require('../src/models/db');

async function seedAdminOrders() {
  const result = await pool.query(`
    WITH stall AS (
      SELECT "id" FROM "Vendor" WHERE "isActive" ORDER BY "id" LIMIT 1
    ), clock AS (
      SELECT NOW() AS now_at,
             date_trunc('day', NOW() AT TIME ZONE 'Asia/Singapore') AS local_day
    ), samples AS (
      SELECT *
      FROM (VALUES (1, 'CONFIRMED', 650), (2, 'COLLECTED', 850)) AS sample(slot, status, total)
    ), order_number AS (
      SELECT COALESCE(MAX(orders."orderNumber"), 1000) AS last_number
      FROM stall
      LEFT JOIN "Order" AS orders ON orders."vendorId" = stall."id"
    )
    INSERT INTO "Order" (
      "vendorId", "orderNumber", "collectionReference", "customerName", "status",
      "pickupWindowStart", "pickupWindowEnd", "totalCents", "createdAt",
      "preparingAt", "readyAt", "collectedAt"
    )
    SELECT stall."id", order_number.last_number + samples.slot,
           'ADMIN-DEMO-' || to_char(clock.local_day, 'YYYYMMDD') || '-' || samples.slot,
           'Admin Demo', samples.status,
           CASE WHEN samples.status = 'COLLECTED' THEN times.created_at ELSE clock.now_at END,
           CASE WHEN samples.status = 'COLLECTED'
                THEN clock.now_at + INTERVAL '1 second' ELSE clock.now_at + INTERVAL '30 minutes' END,
           samples.total, times.created_at,
           CASE WHEN samples.status = 'COLLECTED' THEN times.created_at END,
           CASE WHEN samples.status = 'COLLECTED' THEN times.created_at END,
           CASE WHEN samples.status = 'COLLECTED' THEN clock.now_at END
    FROM stall
    CROSS JOIN clock
    CROSS JOIN samples
    CROSS JOIN order_number
    CROSS JOIN LATERAL (
      SELECT CASE WHEN samples.status = 'COLLECTED'
                  THEN GREATEST(clock.now_at - INTERVAL '20 minutes',
                                clock.local_day AT TIME ZONE 'Asia/Singapore')
                  ELSE clock.now_at END AS created_at
    ) AS times
    ON CONFLICT ("collectionReference") DO NOTHING
  `);

  console.log(`Inserted ${result.rowCount} admin demo orders. An active stall is required.`);
}

seedAdminOrders()
  .catch((error) => {
    console.error('Admin order seed failed:', error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
