const { test, expect } = require('@playwright/test');
const BASE = 'http://localhost:3001';
const names = page => page.locator('#stall-grid .stall-card__name');
const chip = (page, key) => page.locator(`#cuisine-list [data-cuisine="${key}"]`);
const ready = async page => {
  await expect(page.locator('#stall-grid')).toHaveAttribute('aria-busy', 'false');
  await expect(page.locator('#stall-error')).toBeHidden();
};

test('homepage search submits a real dish and selected food court to the catalogue', async ({ page }) => {
  await page.goto(BASE);
  const form = page.locator('#homeSearchForm');
  await form.getByRole('combobox').selectOption('Food Court 6');
  await form.getByRole('searchbox').fill('Salmon Teriyaki Rice');
  await form.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page).toHaveURL(/\/customer\/menu\.html/);
  await ready(page);
  await expect(names(page)).toHaveText(['Japanese Food']);
  await expect(page.locator('#stall-search')).toHaveValue('Salmon Teriyaki Rice');
  await expect(page.locator('[data-court="6"]')).toHaveAttribute('aria-pressed', 'true');
});

for (const [label, key, expected] of [
  ['Local', 'local', 'Ah Seng Chicken Rice'],
  ['Asian', 'asian', 'Japanese Food'],
  ['Western', 'western', 'Western Food'],
  ['Vegetarian', 'vegetarian', null],
  ['Beverages', 'beverages', 'Our Sweet Toast'],
  ['Snacks & Desserts', 'snacks-desserts', 'Foodgonomy'],
]) {
  test(`homepage ${label} tile opens its live catalogue filter`, async ({ page, request }) => {
    await page.goto(BASE);
    await page.locator('.cuisine-tile').getByText(label, { exact: true }).click();
    await expect(page).toHaveURL(/\/customer\/menu\.html/);
    await ready(page);
    await expect(chip(page, key)).toHaveAttribute('aria-pressed', 'true');
    const res = await request.get(`${BASE}/stalls/discover?cuisine=${key}`);
    expect(res.status()).toBe(200);
    const rows = await res.json();
    if (rows.length) await expect(names(page)).toHaveText(rows.map(row => row.name));
    else await expect(names(page)).toHaveCount(0);
    if (expected) expect(rows.map(row => row.name)).toContain(expected);
    if (!rows.length) await expect(page.locator('#stall-empty')).toBeVisible();
  });
}

test('live keyword and cuisine filters combine; clear resets them', async ({ page }) => {
  await page.goto(`${BASE}/customer/menu.html?court=Food%20Court%206`);
  await ready(page);
  await page.locator('#stall-search').fill('Salmon Teriyaki Rice');
  await expect(names(page)).toHaveText(['Japanese Food']);
  await chip(page, 'western').click();
  await expect(page.locator('#stall-empty')).toBeVisible();
  await chip(page, 'japanese').click();
  await expect(names(page)).toHaveText(['Japanese Food']);
  await page.locator('#clear-filters').click();
  await ready(page);
  await expect(page.locator('#stall-search')).toHaveValue('');
  await expect(chip(page, 'all')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-court="all"]')).toHaveAttribute('aria-pressed', 'true');
  expect(await names(page).count()).toBeGreaterThan(1);
});

test('header search focuses the visible homepage search field', async ({ page }) => {
  await page.goto(BASE);
  await page.locator('.header-search').click();
  await expect(page.locator('#homeSearchForm input[type="search"]')).toBeFocused();
});

test('search error is distinct from no matching results', async ({ page }) => {
  await page.goto(`${BASE}/customer/menu.html`);
  await ready(page);
  await page.route('**/stalls/discover?**', route => route.fulfill({ status: 503, body: '{}' }));
  await page.locator('#stall-search').fill('test unavailable');
  await expect(page.locator('#stall-error')).toBeVisible();
  await expect(page.locator('#stall-empty')).toBeHidden();
});

// Legacy and normal entry points must use the same live PostgreSQL catalogue.
test('legacy Explore bookmark preserves keyword, cuisine and court', async ({ page }) => {
  const params = new URLSearchParams({ q: 'Salmon Teriyaki Rice', cuisine: 'japanese', court: 'Food Court 6' });
  await page.goto(`${BASE}/#explore?${params}`);
  await expect(page).toHaveURL(/\/customer\/menu\.html/);
  await ready(page);
  await expect(names(page)).toHaveText(['Japanese Food']);
  await expect(page.locator('#stall-search')).toHaveValue('Salmon Teriyaki Rice');
  await expect(chip(page, 'japanese')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-court="6"]')).toHaveAttribute('aria-pressed', 'true');
});

test('View All Stalls opens the unfiltered server catalogue', async ({ page, request }) => {
  await page.goto(BASE);
  await page.getByRole('button', { name: 'View All Stalls' }).click();
  await expect(page).toHaveURL(/\/customer\/menu\.html/);
  await ready(page);
  await expect(page.locator('[data-court="all"]')).toHaveAttribute('aria-pressed', 'true');
  const res = await request.get(`${BASE}/stalls/discover`);
  expect(res.status()).toBe(200);
  const rows = await res.json();
  expect(rows.length).toBeGreaterThan(0);
  await expect(names(page)).toHaveText(rows.map(row => row.name));
});

test('Explore FC6 opens the live catalogue with Food Court 6 selected', async ({ page, request }) => {
  await page.goto(BASE);
  await page.getByRole('button', { name: 'Explore FC6' }).click();
  await expect(page).toHaveURL(/\/customer\/menu\.html/);
  await ready(page);
  await expect(page.locator('[data-court="6"]')).toHaveAttribute('aria-pressed', 'true');
  const res = await request.get(`${BASE}/stalls/discover?court=Food+Court+6`);
  expect(res.status()).toBe(200);
  const rows = await res.json();
  expect(rows.length).toBeGreaterThan(0);
  await expect(names(page)).toHaveText(rows.map(row => row.name));
});
