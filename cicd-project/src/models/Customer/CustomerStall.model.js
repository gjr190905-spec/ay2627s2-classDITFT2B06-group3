const pool = require('../db');
const parseId = require('../../utils/parseId');

module.exports.getAllStalls = async function getAllStalls() {
  const { rows } = await pool.query(
    `SELECT s."id", s."name", s."pickupLocation", f."name" AS "foodCourtName"
    FROM "Stall" s
    JOIN "FoodCourt" f ON f."id" = s."foodCourtId"
    WHERE s."isActive" = true
    ORDER BY f."name", s."name" `,
  );
  return rows;
};

module.exports.getStallById = async function getStallById(id) {
  const stallId = parseId(id);
  if (stallId === null) return null;

  const { rows } = await pool.query(
    `SELECT "id", "name", "pickupLocation"
       FROM "Stall"
      WHERE "id" = $1 AND "isActive" = true`,
    [stallId],
  );
  return rows[0] || null;
};

// Read-only catalogue discovery. Keep the existing /stalls contract unchanged.
// Legacy seed rows have no cuisine; classify known stalls only when the stored
// value is absent. Explicit vendor metadata always wins.
module.exports.discoverStalls = async function discoverStalls({ q, cuisine, court }) {
  const { rows } = await pool.query(`
    WITH catalogue AS (
      SELECT v."id", v."stallName" AS "name", v."pickupLocation",
             v."description", v."isOpen", v."isActive", f."name" AS "foodCourtName",
             COALESCE(NULLIF(btrim(v."cuisine"), ''), CASE lower(v."stallName")
               WHEN 'our sweet toast' THEN 'Breakfast'
               WHEN 'canopy greens' THEN 'Healthy Bowls'
               WHEN 'foodgonomy' THEN 'Dessert'
               WHEN 'japanese food' THEN 'Japanese'
               WHEN 'western food' THEN 'Western'
               WHEN 'hello handmade noodles' THEN 'Noodles'
               WHEN 'ah seng chicken rice' THEN 'Local'
               WHEN 'mdm lim laksa' THEN 'Local'
               WHEN 'kopi corner' THEN 'Beverages'
               WHEN 'wong''s nasi lemak' THEN 'Local'
               ELSE 'Other' END) AS "cuisine",
             (SELECT count(*)::int FROM "MenuItem" m
                WHERE m."vendorId" = v."id" AND m."deletedAt" IS NULL) AS "itemCount"
      FROM "Vendor" v JOIN "FoodCourt" f ON f."id" = v."foodCourtId"
      WHERE v."isActive" AND f."isActive"
    ), normalized AS (
      SELECT *, COALESCE(NULLIF(trim(both '-' from regexp_replace(lower("cuisine"), '[^a-z0-9]+', '-', 'g')), ''), 'other') AS "cuisineKey"
      FROM catalogue
    )
    SELECT * FROM normalized s
    WHERE ($3 = '' OR lower(s."foodCourtName") = lower($3))
      AND ($1 = '' OR strpos(lower(concat_ws(' ', s."name", s."cuisine", s."description", s."foodCourtName")), lower($1)) > 0
        OR EXISTS (SELECT 1 FROM "MenuItem" m WHERE m."vendorId" = s."id" AND m."deletedAt" IS NULL
          AND strpos(lower(concat_ws(' ', m."name", m."description", m."category")), lower($1)) > 0))
      AND ($2 = 'all' OR s."cuisineKey" = $2
        OR ($2 = 'local' AND s."cuisineKey" IN ('breakfast', 'noodles', 'singaporean', 'peranakan'))
        OR ($2 = 'asian' AND s."cuisineKey" IN ('japanese', 'noodles', 'chinese', 'korean', 'thai', 'indian', 'local', 'singaporean', 'peranakan'))
        OR ($2 = 'snacks-desserts' AND s."cuisineKey" IN ('dessert', 'desserts', 'snacks', 'breakfast'))
        OR ($2 = 'beverages' AND (s."cuisineKey" IN ('drinks', 'beverage') OR EXISTS (
          SELECT 1 FROM "MenuItem" m WHERE m."vendorId" = s."id" AND m."deletedAt" IS NULL
          AND lower(concat_ws(' ', m."name", m."category")) ~ '(^|[^a-z])(coffee|tea|kopi|teh|juice|beverage|drinks|cocoa|horlicks)([^a-z]|$)')))
        OR ($2 = 'vegetarian' AND (s."cuisineKey" = 'vegan' OR EXISTS (
          SELECT 1 FROM "MenuItem" m WHERE m."vendorId" = s."id" AND m."deletedAt" IS NULL
          AND (lower(btrim(m."category")) IN ('vegetarian', 'vegan') OR lower(btrim(m."name")) ~ '^(vegetarian|vegan)([^a-z]|$)')))))
    ORDER BY s."foodCourtName", s."name", s."id"
  `, [q, cuisine, court]);
  return rows;
};
