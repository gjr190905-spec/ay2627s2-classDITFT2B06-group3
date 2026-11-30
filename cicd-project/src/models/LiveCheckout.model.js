'use strict';
const crypto = require('node:crypto');
const pool = require('./db');
const { insertOrderPlaced } = require('./CustomerNotifications.model');

function problem(status, message) { const e = new Error(message); e.status = status; return e; }
function validId(x) { const n = Number(x); return Number.isSafeInteger(n) && n > 0 ? n : null; }
function isoOf(value) { if (typeof value !== 'string' || value.length > 100) return null; const v = value.trim(); return Number.isFinite(Date.parse(v)) ? v : null; }

const MAX_LINES = 30, MAX_QTY = 20;

function parseBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw problem(400, 'Invalid checkout request.');
  const stallId = validId(body.stallId), pickupAt = isoOf(body.pickupAt);
  if (!stallId || !pickupAt) throw problem(400, 'Select a valid stall and pickup time.');
  if (Date.parse(pickupAt) <= Date.now()) throw problem(409, 'That pickup time has passed.');
  if (!Array.isArray(body.items) || !body.items.length || body.items.length > MAX_LINES) throw problem(400, 'Choose 1 to 30 menu items.');
  if (body.loyaltyRewardId != null || body.promoVoucherId != null) throw problem(409, 'Vouchers and rewards cannot be applied until server-side verification is ready.');
  const quantities = new Map();
  for (const line of body.items) {
    const itemId = validId(line?.menuItemId);
    if (!itemId || !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > MAX_QTY) throw problem(400, 'Invalid menu item or quantity.');
    quantities.set(itemId, (quantities.get(itemId) || 0) + line.quantity);
    if (quantities.get(itemId) > MAX_QTY) throw problem(400, 'Maximum 20 per menu item.');
  }
  const notes = typeof body.notes === 'string' ? body.notes.trim() : '';
  if (notes.length > 250) throw problem(400, 'Order notes must be at most 250 characters.');
  return { stallId, pickupAt, items: [...quantities].map(([menuItemId, quantity]) => ({ menuItemId, quantity })), notes };
}

async function stalls(stallId) {
  const args = [], where = stallId ? 'WHERE v.id = $1' : '';
  if (stallId) args.push(stallId);
  const { rows } = await pool.query(`
    SELECT v."id", v."stallName" AS name, v."cuisine", v."description",
           v."isOpen", v."accent", v."imagePath" AS image_path,
           f."name" AS food_court_name
    FROM "Vendor" v
    LEFT JOIN "FoodCourt" f ON f."id" = v."foodCourtId"
    ${where}
    ORDER BY v."stallName"`, args);
  return rows.map(r => ({
    id: Number(r.id), name: r.name, cuisine: r.cuisine,
    description: r.description, isOpen: r.isopen,
    foodCourtName: r.food_court_name, accent: r.accent, image_path: r.image_path
  }));
}

async function menu(stallId) {
  const { rows } = await pool.query(`
    SELECT "id", "vendorId" AS stall_id, "name", "description", "category",
           "priceCents" AS price_cents, "isAvailable" AS is_available,
           "imagePath" AS image_path, "isFeatured" AS is_featured
    FROM "MenuItem"
    WHERE "vendorId" = $1 AND "deletedAt" IS NULL
    ORDER BY "name"`, [stallId]);
  return rows.map(r => ({
    id: Number(r.id), stallId: Number(r.stall_id), name: r.name,
    description: r.description, category: r.category,
    priceCents: Number(r.price_cents), isAvailable: r.is_available,
    image_path: r.image_path, isFeatured: r.is_featured
  }));
}

async function windows(stallId) {
  const { rows } = await pool.query(`
    SELECT pw."id", pw."startTime", pw."endTime", pw."maxOrders", pw."bookedCount"
    FROM "PickupWindow" pw
    JOIN "Vendor" v ON v."id" = pw."stallId"
    WHERE pw."stallId" = $1
      AND v."isOpen" = true
      AND pw."startTime" > NOW()
      AND pw."isActive" = true
    ORDER BY pw."startTime"
    LIMIT 100`, [stallId]);
  return rows.map(r => ({
    id: Number(r.id),
    startTime: r.startTime,
    endTime: r.endTime,
    spacesLeft: Math.max(0, r.maxOrders - r.bookedCount),
    isFull: r.bookedCount >= r.maxOrders
  }));
}

async function orderRows(customerId, orderId) {
  const args = [customerId], extra = orderId ? ' AND o."id" = $2' : '';
  if (orderId) args.push(orderId);
  const { rows } = await pool.query(`
    SELECT o."id", o."orderNumber", o."status", o."totalCents",
           o."pickupWindowStart", o."pickupWindowEnd", o."createdAt", o."notes",
           o."vendorId" AS stall_id,
           v."stallName" AS stall_name,
           f."name" AS food_court_name,
           COALESCE(json_agg(json_build_object(
             'name', i."name",
             'quantity', i."quantity",
             'priceCents', i."unitPriceCents",
             'menuItemId', i."menuItemId"
           ) ORDER BY i."id") FILTER (WHERE i."id" IS NOT NULL), '[]'::json) AS items
    FROM "Order" o
    JOIN "Vendor" v ON v."id" = o."vendorId"
    LEFT JOIN "FoodCourt" f ON f."id" = v."foodCourtId"
    LEFT JOIN "OrderItem" i ON i."orderId" = o."id"
    WHERE o."customerId" = $1 ${extra}
    GROUP BY o."id", v."id", f."id"
    ORDER BY o."id" DESC
    LIMIT 100`, args);
  return rows.map(r => ({
    id: Number(r.id), orderNumber: r.orderNumber, status: r.status,
    totalCents: r.totalCents, pickupWindowStart: r.pickupWindowStart,
    pickupWindowEnd: r.pickupWindowEnd, createdAt: r.createdAt,
    notes: r.notes, stallId: Number(r.stall_id), stallName: r.stall_name,
    foodCourtName: r.food_court_name, items: r.items
  }));
}

async function createOrder(userId, body) {
  const customerId = validId(userId);
  if (!customerId) throw problem(401, 'Sign in to place an order.');
  const { stallId, pickupAt, items, notes } = parseBody(body);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: users } = await client.query(
      `SELECT "id" FROM "Person" WHERE "id" = $1 AND "role" = 'customer' AND "isActive" = true`,
      [customerId]);
    if (!users.length) throw problem(403, 'Active customer account required.');

    const { rows: ss } = await client.query(
      `SELECT "id", "stallName", "capacityPerSlot", "isOpen"
       FROM "Vendor" WHERE "id" = $1 AND "isActive" = true FOR UPDATE`,
      [stallId]);
    if (!ss.length || !ss[0].isOpen) throw problem(409, 'The selected stall is not open.');

    const { rows: ww } = await client.query(
      `SELECT "id", "startTime", "endTime", "maxOrders", "bookedCount"
       FROM "PickupWindow"
       WHERE "id" = $1 AND "stallId" = $2 AND "isActive" = true FOR UPDATE`,
      // pickupAt here is the window ID sent from the client
      [pickupAt, stallId]);
    if (!ww.length) throw problem(409, 'This pickup time is not available. Choose another.');
    if (new Date(ww[0].startTime) <= new Date()) throw problem(409, 'Pickup time is no longer available.');
    if (ww[0].bookedCount >= ww[0].maxOrders) throw problem(409, 'This pickup time is fully booked.');

    const itemIds = items.map(i => i.menuItemId);
    const { rows: mm } = await client.query(
      `SELECT "id", "name", "priceCents", "isAvailable"
       FROM "MenuItem"
       WHERE "vendorId" = $1 AND "id" = ANY($2::int[]) AND "deletedAt" IS NULL FOR SHARE`,
      [stallId, itemIds]);
    const byId = new Map(mm.map(row => [Number(row.id), row]));
    if (items.some(i => !byId.has(i.menuItemId) || !byId.get(i.menuItemId).isAvailable))
      throw problem(409, 'One or more menu items are unavailable.');

    const total = items.reduce((n, i) => n + i.quantity * Number(byId.get(i.menuItemId).priceCents), 0);
    if (!Number.isSafeInteger(total) || total <= 0) throw problem(400, 'Invalid order total.');

    const { rows: [nextNum] } = await client.query(
      `SELECT COALESCE(MAX("orderNumber"), 1000) + 1 AS n FROM "Order" WHERE "vendorId" = $1`,
      [stallId]);
    const orderNumber = nextNum.n;
    const reference = `ML-${stallId}-${orderNumber}`;

    const { rows: [order] } = await client.query(
      `INSERT INTO "Order"
         ("vendorId", "orderNumber", "customerId", "pickupWindowId",
          "collectionReference", "customerName", "status",
          "pickupWindowStart", "pickupWindowEnd", "totalCents", "notes")
       VALUES ($1,$2,$3,$4,$5,
         (SELECT "name" FROM "Person" WHERE "id"=$3),
         'CONFIRMED',$6,$7,$8,$9)
       RETURNING "id"`,
      [stallId, orderNumber, customerId, ww[0].id, reference,
       ww[0].startTime, ww[0].endTime, total, notes]);

    await client.query(
      `UPDATE "PickupWindow" SET "bookedCount" = "bookedCount" + 1 WHERE "id" = $1`,
      [ww[0].id]);

    for (const line of items) {
      const item = byId.get(line.menuItemId);
      await client.query(
        `INSERT INTO "OrderItem" ("orderId", "menuItemId", "name", "unitPriceCents", "quantity")
         VALUES ($1,$2,$3,$4,$5)`,
        [order.id, line.menuItemId, item.name, item.priceCents, line.quantity]);
    }

    const confirmed = {
      id: Number(order.id), orderNumber, status: 'CONFIRMED',
      pickupWindowStart: ww[0].startTime, pickupWindowEnd: ww[0].endTime,
      notes, totalCents: total, stallId, stallName: ss[0].stallName,
      items: items.map(line => ({
        menuItemId: line.menuItemId,
        name: byId.get(line.menuItemId).name,
        priceCents: byId.get(line.menuItemId).priceCents,
        quantity: line.quantity
      }))
    };

    await insertOrderPlaced(client, { customerId, orderId: order.id, orderNumber: reference, stallName: ss[0].stallName });
    await client.query('COMMIT');
    return confirmed;
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch (e) { console.error('Order rollback:', e.message); }
    throw error;
  } finally { client.release(); }
}

async function cancelOrder(customerId, orderId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `UPDATE "Order" SET "status" = 'CANCELLED', "cancelledAt" = NOW()
       WHERE "id" = $1 AND "customerId" = $2 AND "status" IN ('CONFIRMED','PREPARING')
       RETURNING "id", "pickupWindowId"`,
      [orderId, customerId]);
    if (!rows.length) throw problem(409, 'Order cannot be cancelled after preparation begins.');
    if (rows[0].pickupWindowId) {
      await client.query(
        `UPDATE "PickupWindow" SET "bookedCount" = GREATEST("bookedCount" - 1, 0) WHERE "id" = $1`,
        [rows[0].pickupWindowId]);
    }
    await client.query('COMMIT');
    return { ok: true };
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch (e) { console.error('Cancel rollback:', e.message); }
    throw error;
  } finally { client.release(); }
}

module.exports = { problem, validId, parseBody, stalls, menu, windows, orderRows, createOrder, cancelOrder };