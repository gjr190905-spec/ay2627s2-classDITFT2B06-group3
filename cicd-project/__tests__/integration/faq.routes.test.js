const request = require('supertest');
const app = require('../../src/app');
const pool = require('../../src/models/db');
const { hashPassword } = require('../../src/services/password-security');

const ADMIN_EMAIL = 'faq-admin@makanliao.sg';
const CUSTOMER_EMAIL = 'faq-customer@makanliao.sg';
const VENDOR_EMAIL = 'faq-vendor@makanliao.sg';
const PASSWORD = 'Password123!';

const validFaq = (overrides = {}) => ({
  question: 'How do I order?',
  answer: 'Pick a stall and add items to your cart.',
  category: 'Ordering',
  ...overrides,
});

async function insertAccount(email, name, role) {
  const passwordHash = await hashPassword(PASSWORD);
  const { rows } = await pool.query(
    `INSERT INTO "Person" ("email", "name", "role", "isActive")
     VALUES ($1, $2, $3, TRUE)
     ON CONFLICT ("email") DO UPDATE SET "role" = $3, "isActive" = TRUE
     RETURNING "id"`,
    [email, name, role],
  );
  await pool.query(
    `INSERT INTO "PersonCredential" ("personId", "passwordHash")
     VALUES ($1, $2)
     ON CONFLICT ("personId") DO UPDATE SET "passwordHash" = EXCLUDED."passwordHash"`,
    [rows[0].id, passwordHash],
  );
}

async function loginAs(email) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email, password: PASSWORD });
  expect(res.status).toBe(200);
  return agent;
}

const TEST_EMAILS = [ADMIN_EMAIL, CUSTOMER_EMAIL, VENDOR_EMAIL];

beforeEach(async () => {
  await pool.query('DELETE FROM "FAQ"');
  await insertAccount(ADMIN_EMAIL, 'FAQ Admin', 'admin');
  await insertAccount(CUSTOMER_EMAIL, 'FAQ Customer', 'customer');
  await insertAccount(VENDOR_EMAIL, 'FAQ Vendor', 'vendor');
});

afterAll(async () => {
  await pool.query('DELETE FROM "FAQ"');
  await pool.query(
    `DELETE FROM "PersonCredential" WHERE "personId" IN
       (SELECT "id" FROM "Person" WHERE "email" = ANY($1))`,
    [TEST_EMAILS],
  );
  await pool.query('DELETE FROM "Person" WHERE "email" = ANY($1)', [TEST_EMAILS]);
  await pool.end();
});

describe('GET /api/faqs (customers and vendors)', () => {
  test('returns only published FAQs and never exposes the publication flag', async () => {
    await pool.query(
      `INSERT INTO "FAQ" ("question", "answer", "category", "isPublished") VALUES
        ('Published one', 'Answer', 'Ordering', TRUE),
        ('Hidden draft', 'Secret answer', 'Payment', FALSE)`,
    );

    const res = await request(app).get('/api/faqs');

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].question).toBe('Published one');
    expect(res.body[0]).not.toHaveProperty('isPublished');
    expect(JSON.stringify(res.body)).not.toContain('Hidden draft');
  });

  test('filters published FAQs by category and rejects an unknown category', async () => {
    await pool.query(
      `INSERT INTO "FAQ" ("question", "answer", "category", "isPublished") VALUES
        ('Order question', 'A', 'Ordering', TRUE),
        ('Payment question', 'B', 'Payment', TRUE)`,
    );

    const filtered = await request(app).get('/api/faqs?category=Payment');
    expect(filtered.status).toBe(200);
    expect(filtered.body.map((faq) => faq.question)).toEqual(['Payment question']);

    const invalid = await request(app).get('/api/faqs?category=Unknown');
    expect(invalid.status).toBe(400);
  });
});

describe('FAQ management authorisation', () => {
  test('rejects anonymous, customer and vendor callers', async () => {
    expect((await request(app).get('/api/faqs/all')).status).toBe(401);
    expect((await request(app).post('/api/faqs').send(validFaq())).status).toBe(401);

    const customer = await loginAs(CUSTOMER_EMAIL);
    expect((await customer.get('/api/faqs/all')).status).toBe(403);
    expect((await customer.put('/api/faqs/1').send(validFaq())).status).toBe(403);

    const vendor = await loginAs(VENDOR_EMAIL);
    expect((await vendor.get('/api/faqs/all')).status).toBe(403);
    expect((await vendor.post('/api/faqs').send(validFaq())).status).toBe(403);
    expect((await vendor.patch('/api/faqs/1/published').send({ isPublished: true })).status).toBe(
      403,
    );
    expect((await vendor.delete('/api/faqs/1')).status).toBe(403);
  });
});

describe('Admin FAQ workflow', () => {
  test('creates unpublished FAQs that only admins can list', async () => {
    const admin = await loginAs(ADMIN_EMAIL);

    // A client asking for "published" at creation time is ignored.
    const created = await admin.post('/api/faqs').send(validFaq({ isPublished: true }));
    expect(created.status).toBe(201);
    expect(created.body.isPublished).toBe(false);

    expect((await request(app).get('/api/faqs')).body).toHaveLength(0);

    const all = await admin.get('/api/faqs/all');
    expect(all.status).toBe(200);
    expect(all.body).toHaveLength(1);
    expect(all.body[0].isPublished).toBe(false);
    expect(all.body[0].question).toBe('How do I order?');
  });

  test('publishing and unpublishing really changes public visibility', async () => {
    const admin = await loginAs(ADMIN_EMAIL);
    const created = (await admin.post('/api/faqs').send(validFaq())).body;

    const published = await admin
      .patch(`/api/faqs/${created.id}/published`)
      .send({ isPublished: true });
    expect(published.status).toBe(200);
    expect(published.body.isPublished).toBe(true);
    expect((await request(app).get('/api/faqs')).body).toHaveLength(1);

    const unpublished = await admin
      .patch(`/api/faqs/${created.id}/published`)
      .send({ isPublished: false });
    expect(unpublished.status).toBe(200);
    expect(unpublished.body.isPublished).toBe(false);
    expect((await request(app).get('/api/faqs')).body).toHaveLength(0);
  });

  test('editing does not accidentally change the publication status', async () => {
    const admin = await loginAs(ADMIN_EMAIL);
    const created = (await admin.post('/api/faqs').send(validFaq())).body;
    await admin.patch(`/api/faqs/${created.id}/published`).send({ isPublished: true });

    const edited = await admin
      .put(`/api/faqs/${created.id}`)
      .send(validFaq({ question: 'Edited question?', isPublished: false }));
    expect(edited.status).toBe(200);
    expect(edited.body.question).toBe('Edited question?');
    expect(edited.body.isPublished).toBe(true);

    const all = await admin.get('/api/faqs/all');
    expect(all.body[0].question).toBe('Edited question?');
    expect(all.body[0].isPublished).toBe(true);
  });

  test('validates input and returns useful status codes', async () => {
    const admin = await loginAs(ADMIN_EMAIL);

    const badCreate = await admin
      .post('/api/faqs')
      .send({ question: '', answer: '', category: 'Bad' });
    expect(badCreate.status).toBe(400);

    const badPublish = await admin.patch('/api/faqs/1/published').send({ isPublished: 'yes' });
    expect(badPublish.status).toBe(400);

    const missing = await admin.patch('/api/faqs/999999/published').send({ isPublished: true });
    expect(missing.status).toBe(404);

    expect((await admin.put('/api/faqs/abc').send(validFaq())).status).toBe(400);
    expect((await admin.delete('/api/faqs/999999')).status).toBe(404);
  });

  test('deletes an FAQ', async () => {
    const admin = await loginAs(ADMIN_EMAIL);
    const created = (await admin.post('/api/faqs').send(validFaq())).body;

    const deleted = await admin.delete(`/api/faqs/${created.id}`);
    expect(deleted.status).toBe(200);
    expect((await admin.get('/api/faqs/all')).body).toHaveLength(0);
  });
});
