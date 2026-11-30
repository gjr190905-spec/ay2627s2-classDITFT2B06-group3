// Install only the feature-owned additive schema, in dependency order.
const fs = require('node:fs');
const path = require('node:path');
const { Pool } = require('pg');
const files = [
  '20261124_profile_photos.sql', '20261124_vendor_weekly_order_facts.sql',
  '20261125_pickup_collection_passes.sql', '20261126_customer_order_notifications.sql',
  '20261127_customer_review_submission.sql', '20261126_role_activity_notifications.sql',
  '20261130_how_it_works.sql',
];
async function apply(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SET LOCAL search_path=public,pg_catalog; SET LOCAL lock_timeout='5s'");
    for (const file of files) await client.query(fs.readFileSync(path.join(__dirname,'../src/database/migrations',file),'utf8'));
    await client.query('COMMIT');
    console.log('PASS: feature migrations installed');
  } catch(e) { await client.query('ROLLBACK'); throw e; }
  finally { client.release(); }
}
module.exports = apply;
if (require.main === module) {
  if (!process.env.DATABASE_URL) throw Error('Explicit DATABASE_URL required');
  const pool = new Pool({connectionString:process.env.DATABASE_URL});
  apply(pool).catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>pool.end());
}
