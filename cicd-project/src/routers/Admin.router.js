const express = require('express');
const pool = require('../models/db');
const { listAccounts, updateAccountStatus } = require('../controllers/Admin.controller');

const router = express.Router();

// Mount admin session middleware on this router once sign-in is integrated.
router.get('/accounts', listAccounts);
router.patch('/accounts/:id/status', updateAccountStatus);

router.get('/metrics', async (req, res, next) => {
  try {
    const result = await pool.query(`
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

    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
