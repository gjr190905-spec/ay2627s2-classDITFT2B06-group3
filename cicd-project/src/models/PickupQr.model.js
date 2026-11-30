'use strict';
const crypto = require('node:crypto');
const pool = require('./db');

// Only these known, explicitly verified column names are ever interpolated into SQL.
const ALLOWED = Object.freeze({
  id: ['id'],
  customer: ['customerId'],
  status: ['status'],
  stall: ['vendorId'],
  number: ['orderNumber'],
});
function problem(status, message) { const e = new Error(message); e.status = status; return e; }
function positiveId(value) {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 1) throw problem(400, 'Invalid order or account ID.');
  return n;
}
function validCode(code) { return typeof code === 'string' && /^MLP-[a-f0-9]{64}$/.test(code); }
function digest(code) { return crypto.createHash('sha256').update(code).digest('hex'); }
function choose(cols, candidates, required = true) {
  const result = candidates.find(x => cols.has(x));
  if (!result && required) throw problem(503, 'Pickup integration unavailable: incompatible order schema.');
  return result || null;
}
async function columns(db) {
  const { rows } = await db.query(`SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'Order'`);
  const names = new Set(rows.map(x => x.column_name));
  const result = Object.fromEntries(Object.entries(ALLOWED).map(([key, choices]) => [key, `"${choose(names, choices)}"`]));
  return result;
}
function orderNumberExpr(schema) { return schema.number ? `o.${schema.number}::text` : `o.${schema.id}::text`; }
async function readyOrdersForCustomer(customerId) {
  const uid = positiveId(customerId);
  const s = await columns(pool);
  const result = await pool.query(`SELECT o.${s.id}::text AS id, ${orderNumberExpr(s)} AS order_number
    FROM public."Order" o WHERE o.${s.customer}=$1 AND UPPER(o.${s.status}::text)='READY'
    ORDER BY o.${s.id} DESC LIMIT 50`, [uid]);
  return result.rows.map(r => ({ id: Number(r.id), orderNumber: r.order_number }));
}
async function issueForCustomer(customerId, orderId) {
  const uid = positiveId(customerId), oid = positiveId(orderId);
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const s = await columns(db);
    const { rows } = await db.query(`SELECT UPPER(o.${s.status}::text) AS status, ${orderNumberExpr(s)} AS order_number
      FROM public."Order" o WHERE o.${s.id}=$1 AND o.${s.customer}=$2 FOR UPDATE`, [oid, uid]);
    if (!rows.length) throw problem(404, 'Order not found in your account.');
    if (rows[0].status === 'COLLECTED') throw problem(409, 'Order has already been collected.');
    if (rows[0].status === 'CANCELLED') throw problem(409, 'Order has been cancelled.');

    const payRes = await db.query('SELECT payment_status, payment_method FROM payments WHERE order_id = $1', [oid]);
    if (payRes.rows.length) {
      const p = payRes.rows[0];
      const method = p.payment_method;
      const status = p.payment_status;
      // Allow QR issuance if payment is PENDING, PAID, or missing; block only if already FAILED.
      // Customers do not need to wait for payment to be PAID before getting a QR code.
      if (method && ['CARD', 'PAYNOW'].includes(String(method).toUpperCase()) && status === 'FAILED') {
        throw problem(409, 'Payment failed. A new payment may be initiated before requesting a QR code.');
      }
    }

    const existing = await db.query(`SELECT collected_at FROM pickup_collection_passes WHERE order_id=$1 FOR UPDATE`, [oid]);
    if (existing.rows.length) {
      if (existing.rows[0].collected_at) throw problem(409, 'Order has already been collected.');
      await db.query('COMMIT');
      return { alreadyIssued: true, orderNumber: rows[0].order_number };
    }

    const code = `MLP-${crypto.randomBytes(32).toString('hex')}`;
    await db.query(`INSERT INTO pickup_collection_passes (order_id, token_hash, issued_at, collected_at, collected_by)
      VALUES ($1,$2,NOW(),NULL,NULL)`,
    [oid, digest(code)]);
    await db.query('COMMIT');
    return { code, orderNumber: rows[0].order_number };
  } catch (error) { await db.query('ROLLBACK'); throw error; }
  finally { db.release(); }
}
async function inspectForVendor(vendorStallId, code, confirm = false, vendorUserId = null) {
  const stallId = positiveId(vendorStallId);
  if (!validCode(code)) throw problem(400, 'Scan a valid Makan Liao pickup QR.');
  if (confirm) positiveId(vendorUserId);
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const s = await columns(db);
    const { rows } = await db.query(`SELECT o.${s.id}::text AS id, o.${s.stall}::text AS stall_id,
         UPPER(o.${s.status}::text) AS status, ${orderNumberExpr(s)} AS order_number,
         p.collected_at AS redeemed_at,
          pay.payment_status AS payment_status, pay.payment_method AS payment_method
       FROM pickup_collection_passes p JOIN public."Order" o ON o.${s.id}=p.order_id
        LEFT JOIN payments pay ON pay.order_id = o.${s.id}
      WHERE p.token_hash=$1 FOR UPDATE OF p, o`, [digest(code)]);
    if (!rows.length) throw problem(404, 'Pickup code not found or replaced.');
    const order = rows[0];
    if (Number(order.stall_id) !== stallId) throw problem(403, 'This order belongs to a different stall.');
    if (order.redeemed_at || order.status === 'COLLECTED') throw problem(409, 'Order has already been collected.');
    if (order.status !== 'READY') throw problem(409, 'Order is not ready for collection yet.');
    const paymentStatus = order.payment_status;
    const paymentMethod = order.payment_method;
    if (confirm) {
      if (paymentStatus === 'FAILED') throw problem(409, 'Payment has failed. Collection is not allowed.');
      if (paymentMethod && ['CARD', 'PAYNOW'].includes(String(paymentMethod).toUpperCase()) && paymentStatus !== 'PAID') {
        throw problem(409, 'Payment has not been completed. Collection is not allowed.');
      }
      // Record cash payment confirmed at the counter.
      if (paymentMethod === 'CASH' && paymentStatus !== 'PAID') {
        await db.query(
          `UPDATE payments
           SET payment_status = 'PAID',
               payment_method = 'CASH',
               transaction_reference = $2,
               paid_at = NOW()
           WHERE order_id = $1
             AND payment_status = 'PENDING'`,
          [order.id, `CASH-${order.id}-${Date.now()}`]
        );
      }
      const { rowCount } = await db.query(`UPDATE public."Order" SET ${s.status}='COLLECTED', "collectedAt"=NOW()
        WHERE ${s.id}=$1 AND UPPER(${s.status}::text)='READY'`, [order.id]);
      if (rowCount !== 1) throw problem(409, 'Order status changed; collection was not recorded.');
      await db.query(`INSERT INTO public.collections (order_id,collected_by) VALUES ($1,$2)`, [order.id,vendorUserId]);
      await db.query(`UPDATE pickup_collection_passes SET collected_at=NOW(), collected_by=$2 WHERE order_id=$1`,
        [order.id, vendorUserId]);
    }
    await db.query('COMMIT');
    const finalPaymentStatus = confirm && paymentMethod === 'CASH' ? 'PAID' : (order.payment_status || null);
    return { orderId: Number(order.id), orderNumber: order.order_number,
      orderStatus: confirm ? 'COLLECTED' : 'READY', paymentStatus: finalPaymentStatus,
      message: confirm ? `${order.order_number} marked collected.` : 'Ready order verified. Confirm handover before collecting.' };
  } catch (error) { await db.query('ROLLBACK'); throw error; }
  finally { db.release(); }
}
module.exports = { readyOrdersForCustomer, issueForCustomer, inspectForVendor, validCode, digest, columns, problem };
