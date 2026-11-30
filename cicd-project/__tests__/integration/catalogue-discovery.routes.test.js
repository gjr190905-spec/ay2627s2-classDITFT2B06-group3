const request = require('supertest');
const app = require('../../src/app');
const pool = require('../../src/models/db');
const { deleteVendors } = require('../helpers/cleanup');

const courtName = 'Day 15 Discovery Test Court';
let courtId, japaneseId, westernId, inactiveId;
beforeAll(async () => {
  const court = await pool.query('INSERT INTO "FoodCourt" ("name", "location") VALUES ($1, $2) RETURNING "id"', [courtName, 'Test campus']);
  courtId = court.rows[0].id;
  for (const [name, cuisine, active] of [['Discovery Sakura', 'Japanese', true], ['Discovery Grill', 'Western', true], ['Discovery Hidden', 'Japanese', false]]) {
    const { rows } = await pool.query('INSERT INTO "Vendor" ("foodCourtId", "stallName", "cuisine", "isActive", "isOpen") VALUES ($1, $2, $3, $4, true) RETURNING "id"', [courtId, name, cuisine, active]);
    if (name.endsWith('Sakura')) japaneseId = rows[0].id;
    else if (name.endsWith('Grill')) westernId = rows[0].id;
    else inactiveId = rows[0].id;
  }
  await pool.query(`INSERT INTO "MenuItem" ("stallId", "name", "priceCents", "isAvailable", "category") VALUES
    ($1, 'Discovery Matcha Udon', 400, true, 'Noodles'),
    ($2, 'Discovery Matcha Burger', 450, true, 'Mains'),
    ($1, 'Vegetarian Discovery Bowl', 350, true, 'Vegetarian'),
    ($3, 'Discovery Matcha Hidden', 400, true, 'Noodles')`, [japaneseId, westernId, inactiveId]);
  await pool.query(`INSERT INTO "MenuItem" ("stallId", "name", "priceCents", "isAvailable", "deletedAt") VALUES
    ($1, 'Deleted Discovery Dish', 300, false, now())`, [japaneseId]);
});
afterAll(async () => {
  if (courtId) {
    await deleteVendors(pool, 'v."foodCourtId" = $1', [courtId]);
    await pool.query('DELETE FROM "FoodCourt" WHERE "id" = $1', [courtId]);
  }
  await pool.end();
});
async function discover(filters = {}) {
  const res = await request(app).get('/stalls/discover').query({ court: courtName, ...filters });
  expect(res.status).toBe(200);
  return res.body;
}

test('returns active database stalls with counts and excludes inactive stalls', async () => {
  const rows = await discover();
  expect(rows.map(row => row.id).sort()).toEqual([japaneseId, westernId].sort());
  expect(rows.find(row => row.id === japaneseId)).toMatchObject({ cuisineKey: 'japanese', itemCount: 2, foodCourtName: courtName });
});
test('finds case-insensitive stall names and cuisine names', async () => {
  expect((await discover({ q: 'SAKURA' })).map(row => row.id)).toEqual([japaneseId]);
  expect((await discover({ q: 'JAPANESE' })).map(row => row.id)).toEqual([japaneseId]);
});
test('searches actual dish names and excludes deleted menu items', async () => {
  expect((await discover({ q: 'matcha udon' })).map(row => row.id)).toEqual([japaneseId]);
  expect(await discover({ q: 'Deleted Discovery Dish' })).toEqual([]);
});
test('combines keyword, cuisine and food court using AND', async () => {
  expect((await discover({ q: 'matcha', cuisine: 'western' })).map(row => row.id)).toEqual([westernId]);
  expect(await discover({ q: 'matcha udon', cuisine: 'western' })).toEqual([]);
  expect(await discover({ q: 'matcha', court: 'Nonexistent Court' })).toEqual([]);
});
test('supports broad categories and explicitly labelled vegetarian dishes', async () => {
  expect((await discover({ cuisine: 'asian' })).map(row => row.id)).toEqual([japaneseId]);
  expect((await discover({ cuisine: 'vegetarian' })).map(row => row.id)).toEqual([japaneseId]);
});
test('treats SQL punctuation and wildcard characters as literal search text', async () => {
  expect(await discover({ q: "' OR 1=1 --" })).toEqual([]);
  expect(await discover({ q: '%' })).toEqual([]);
});
test('returns an empty array for a valid unmatched query', async () => {
  expect(await discover({ q: 'no-such-discovery-dish' })).toEqual([]);
});
test('rejects repeated or oversized filter parameters', async () => {
  expect((await request(app).get('/stalls/discover?q=a&q=b')).status).toBe(400);
  expect((await request(app).get('/stalls/discover').query({ q: 'a'.repeat(101) })).status).toBe(400);
  expect((await request(app).get('/stalls/discover').query({ cuisine: 'bad filter' })).status).toBe(400);
});
