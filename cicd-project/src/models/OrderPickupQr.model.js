'use strict';
/**
 * Pickup QR for "Order" (the table the checkout, the customer orders page and the vendor
 * pages all use).
 *
 * Reuses the vendor_qr feature as-is:
 *   - the same one-time token format ("MLP-" + 64 hex) and SHA-256 digest (PickupQr.model)
 *   - the same store, pickup_collection_passes (migrations/20261125_pickup_collection_passes.sql),
 *     where only the digest is kept and a new QR replaces the old one
 *   - the same SVG renderer (PickupQr.svg, built on src/vendor/qrcode)
 *
 * PickupQr.model itself reads a lowercase "orders" table, so it cannot see orders placed
 * through the live checkout. This file is the "Order" equivalent.
 */
const crypto = require('node:crypto');
const pool = require('./db');
const { validCode, digest } = require('./PickupQr.model');
const { qrSvg } = require('./PickupQr.svg');
const { getOrder } = require('./Vendor.order.model');

const MISSING_TABLE = '42P01'; // PostgreSQL "undefined_table"

function problem(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

/** Turn "the passes table doesn't exist" into a message that says how to fix it. */
function explainMissingTable(error) {
  if (error && error.code === MISSING_TABLE) {
    return problem(
      503,
      'Pickup QR is not set up yet. Run database/migrations/20261125_pickup_collection_passes.sql once.',
    );
  }
  return error;
}

/**
 * Give the student a fresh pickup QR for one of their active orders.
 * A new QR replaces any earlier one for the same order.
 *
 * @returns {Promise<{qrCode: string, orderNumber: number, reference: string|null}>}
 */
async function issueForCustomerOrder(customerId, orderId) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const { rows } = await db.query(
      `SELECT "status", "orderNumber", "collectionReference"
         FROM "Order" WHERE "id" = $1 AND "customerId" = $2 FOR UPDATE`,
      [orderId, customerId],
    );
    if (!rows.length) throw problem(404, 'Order not found.');
    if (!['CONFIRMED', 'PREPARING', 'READY'].includes(String(rows[0].status).toUpperCase())) {
      throw problem(409, 'Pickup QR is available only for active orders.');
    }

    const code = `MLP-${crypto.randomBytes(32).toString('hex')}`;
    const issued = await db.query(
      `INSERT INTO pickup_collection_passes (order_id, token_hash, issued_at, collected_at, collected_by)
       VALUES ($1, $2, NOW(), NULL, NULL)
       ON CONFLICT (order_id) DO UPDATE
         SET token_hash = EXCLUDED.token_hash, issued_at = NOW(), collected_at = NULL, collected_by = NULL
         WHERE pickup_collection_passes.collected_at IS NULL`,
      [orderId, digest(code)],
    );
    if (issued.rowCount === 0) throw problem(409, 'Order has already been collected.');
    await db.query('COMMIT');

    return {
      qrCode: `data:image/svg+xml;base64,${Buffer.from(qrSvg(code), 'utf8').toString('base64')}`,
      orderNumber: rows[0].orderNumber,
      reference: rows[0].collectionReference,
    };
  } catch (error) {
    await db.query('ROLLBACK').catch(() => {});
    throw explainMissingTable(error);
  } finally {
    db.release();
  }
}

/**
 * Check a scanned pickup QR at the vendor's counter. Changes nothing: the vendor still
 * confirms payment and handover, then collects the order as usual.
 *
 * @returns {Promise<object>} the order (same shape as GET /vendors/:vendorId/orders/:orderId)
 */
async function reviewForVendor(vendorId, code) {
  if (!validCode(code)) throw problem(400, "That isn't a Makan Liao pickup QR. Scan it again.");

  let pass;
  try {
    const { rows } = await pool.query(
      `SELECT p.order_id AS "orderId", p.collected_at AS "collectedAt", o."vendorId"
         FROM pickup_collection_passes p
         LEFT JOIN "Order" o ON o."id" = p.order_id
        WHERE p.token_hash = $1`,
      [digest(code)],
    );
    [pass] = rows;
  } catch (error) {
    throw explainMissingTable(error);
  }

  if (!pass || pass.vendorId === null) {
    throw problem(404, 'This QR is old or has been replaced. Ask the student to refresh their QR.');
  }
  if (Number(pass.vendorId) !== vendorId) {
    throw problem(403, "This QR is for another stall's order.");
  }

  const order = await getOrder(vendorId, Number(pass.orderId));
  if (!order) throw problem(404, 'Order not found');
  if (pass.collectedAt || order.status === 'COLLECTED') {
    throw problem(409, `Order #${order.orderNumber} has already been collected.`);
  }
  return order;
}

/**
 * After an order is collected (by QR or by number), close its pickup QR so it can't be
 * used again. Best effort: a missing passes table never blocks a collection.
 */
async function closePass(vendorId, orderId) {
  try {
    await pool.query(
      `UPDATE pickup_collection_passes
          SET collected_at = NOW(),
              collected_by = (SELECT "ownerUserId" FROM "Vendor" WHERE "id" = $2)
        WHERE order_id = $1 AND collected_at IS NULL`,
      [orderId, vendorId],
    );
  } catch (error) {
    if (error.code !== MISSING_TABLE) console.error('Could not close pickup QR', error);
  }
}

module.exports = { issueForCustomerOrder, reviewForVendor, closePass };
