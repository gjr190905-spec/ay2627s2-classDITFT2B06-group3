const { test, expect } = require('@playwright/test');
const { randomUUID } = require('node:crypto');

// The original Something CRUD API is still covered by integration tests.
// These browser tests exercise the current product rather than the retired starter page.
const BASE = 'http://localhost:3001';
const PASSWORD = 'TestMakan!2026';
const login = async (page) => {
  await page.goto(`${BASE}/#login`);
  await expect(page.locator('#loginForm')).toBeVisible();
};
const signup = async (page) => {
  await page.goto(`${BASE}/#signup`);
  await expect(page.locator('#signupForm')).toBeVisible();
};
const newEmail = () => `e2e-${randomUUID()}@example.com`;

async function fillSignup(page, email, password = PASSWORD, confirm = password) {
  await page.locator('#signup-name').fill('Regression Customer');
  await page.locator('#signup-email').fill(email);
  await page.locator('#signup-password').fill(password);
  await page.locator('#signup-confirm').fill(confirm);
}

test('homepage renders the campus food application', async ({ page }) => {
  await page.goto(BASE);
  await expect(page.getByRole('heading', { name: 'CRAVING FOR SMTH?' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
});

test('homepage presents featured stalls and cuisine categories', async ({ page }) => {
  await page.goto(BASE);
  await expect(page.getByRole('heading', { name: 'Featured Stalls' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Browse by Cuisine' })).toBeVisible();
  await expect(page.locator('.cuisine-tile')).toHaveCount(6);
});

test('guest can navigate to the real sign-in form', async ({ page }) => {
  await page.goto(BASE);
  await page.locator('.header-actions')
    .getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page.locator('#login-email')).toBeVisible();
  await expect(page.locator('#login-password')).toBeVisible();
});

test('guest can switch between sign-in and customer registration', async ({ page }) => {
  await login(page);
  await page.getByRole('button', { name: /Create a customer account/ }).click();
  await expect(page.locator('#signupForm')).toBeVisible();
  await page.getByRole('button', { name: /Sign in instead/ }).click();
  await expect(page.locator('#loginForm')).toBeVisible();
});

test('blank sign-in fields fail native required validation', async ({ page }) => {
  await login(page);
  await expect(page.locator('#login-email')).toHaveJSProperty('required', true);
  await expect(page.locator('#login-password')).toHaveJSProperty('required', true);
  expect(await page.locator('#loginForm').evaluate((form) => form.checkValidity())).toBe(false);
});

test('malformed login email fails native email validation', async ({ page }) => {
  await login(page);
  await page.locator('#login-email').fill('invalid-email');
  await page.locator('#login-password').fill(PASSWORD);
  expect(await page.locator('#login-email').evaluate((field) => field.validity.typeMismatch)).toBe(true);
});

test('sign-in password visibility is reversible without changing its value', async ({ page }) => {
  await login(page);
  const field = page.locator('#login-password');
  await field.fill(PASSWORD);
  await page.getByRole('button', { name: 'Show sign-in password' }).click();
  await expect(field).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Hide sign-in password' }).click();
  await expect(field).toHaveAttribute('type', 'password');
  await expect(field).toHaveValue(PASSWORD);
});

test('registration exposes all four required account fields', async ({ page }) => {
  await signup(page);
  for (const field of ['#signup-name', '#signup-email', '#signup-password', '#signup-confirm']) {
    await expect(page.locator(field)).toBeVisible();
    await expect(page.locator(field)).toHaveJSProperty('required', true);
  }
});

test('registration gives feedback for insufficient password complexity', async ({ page }) => {
  await signup(page);
  await page.locator('#signup-password').fill('lowercaseonly');
  await expect(page.locator('[data-signup-password-rules]')).toContainText('uppercase');
  await page.locator('#signup-password').fill(PASSWORD);
  await expect(page.locator('[data-signup-password-rules]')).toContainText('Password requirements met');
});

test('registration rejects mismatched password confirmation', async ({ page }) => {
  await signup(page);
  await fillSignup(page, newEmail(), PASSWORD, 'OtherMakan!2026');
  await page.locator('#signupForm button[type="submit"]').click();
  await expect(page.locator('#toast')).toContainText('Your passwords do not match.');
  await expect(page.locator('#signupForm')).toBeVisible();
});

test('signed-out guest cannot open a private profile', async ({ page }) => {
  await page.goto(`${BASE}/#profile`);
  await expect(page.locator('#loginForm')).toBeVisible();
  const res = await page.request.get(`${BASE}/api/auth/me`);
  expect(res.status()).toBe(200);
  expect((await res.json()).user).toBeNull();
});

test('customer registration persists a session and permits login in a fresh browser context', async ({ page, browser }) => {
  const email = newEmail();
  await signup(page);
  await fillSignup(page, email);
  const created = page.waitForResponse((r) => r.url().endsWith('/api/auth/signup') && r.request().method() === 'POST');
  await page.locator('#signupForm button[type="submit"]').click();
  expect((await created).status()).toBe(201);
  await expect(page.getByRole('heading', { name: 'CRAVING FOR SMTH?' })).toBeVisible();
  const me = await page.request.get(`${BASE}/api/auth/me`);
  expect((await me.json()).user).toMatchObject({ email, role: 'customer' });
  const second = await browser.newContext();
  try {
    const other = await second.newPage();
    await login(other);
    await other.locator('#login-email').fill(email);
    await other.locator('#login-password').fill(PASSWORD);
    const signedIn = other.waitForResponse((r) => r.url().endsWith('/api/auth/login') && r.request().method() === 'POST');
    await other.locator('#loginForm button[type="submit"]').click();
    expect((await signedIn).status()).toBe(200);
    await expect(other.getByRole('heading', { name: 'CRAVING FOR SMTH?' })).toBeVisible();
    const fresh = await other.request.get(`${BASE}/api/auth/me`);
    expect((await fresh.json()).user).toMatchObject({ email, role: 'customer' });
  } finally {
    await second.close();
  }
});

test('unknown account is rejected by the real authentication endpoint', async ({ page }) => {
  await login(page);
  await page.locator('#login-email').fill(newEmail());
  await page.locator('#login-password').fill(PASSWORD);
  const rejected = page.waitForResponse((r) => r.url().endsWith('/api/auth/login') && r.request().method() === 'POST');
  await page.locator('#loginForm button[type="submit"]').click();
  expect((await rejected).status()).toBe(401);
  await expect(page.locator('#loginForm')).toBeVisible();
  const me = await page.request.get(`${BASE}/api/auth/me`);
  expect((await me.json()).user).toBeNull();
});
