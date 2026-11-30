'use strict';
const pool = require('./db');

function invalid(message) {
  return Object.assign(new Error(message), { status: 400 });
}
function text(value, max, label) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw invalid(`${label} must contain 1–${max} characters.`);
  }
  return value.trim();
}
function validate(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      !Number.isSafeInteger(body.revision) || body.revision < 1 ||
      !Array.isArray(body.steps) || body.steps.length !== 4) {
    throw invalid('Supply the current revision and exactly four instruction steps.');
  }
  return {
    heading: text(body.heading, 120, 'Heading'),
    intro: text(body.intro, 600, 'Introduction'),
    steps: body.steps.map((step, i) => ({
      title: text(step?.title, 100, `Step ${i + 1} title`),
      description: text(step?.description, 800, `Step ${i + 1} description`),
    })),
    bannerTitle: text(body.bannerTitle, 120, 'Closing heading'),
    bannerText: text(body.bannerText, 600, 'Closing text'),
  };
}
function result(row) {
  return { ...row.content, revision: row.revision, updatedAt: row.updated_at };
}
async function get() {
  const { rows } = await pool.query('SELECT content, revision, updated_at FROM how_it_works_content WHERE id = 1');
  if (!rows[0]) throw Object.assign(new Error('Guide has not been initialized.'), { status: 503 });
  return result(rows[0]);
}
async function update(body) {
  const content = validate(body);
  const { rows } = await pool.query(
    `UPDATE how_it_works_content SET content=$1::jsonb, revision=revision+1, updated_at=now()
     WHERE id=1 AND revision=$2 RETURNING content, revision, updated_at`,
    [JSON.stringify(content), body.revision],
  );
  if (!rows[0]) throw Object.assign(new Error('The guide changed since you opened it. Reload before saving.'), { status: 409 });
  return result(rows[0]);
}
module.exports = { get, update, validate };
