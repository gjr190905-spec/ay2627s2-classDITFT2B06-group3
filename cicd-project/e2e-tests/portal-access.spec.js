const { test, expect } = require('@playwright/test');
const { signIn, vendorSignIn } = require('./portal-login.cjs');
const BASE='http://localhost:3001';
const customer = page => signIn(page,'odxny@example.com','Password123!');
for (const [role,login,landing] of [
 ['vendor',page=>vendorSignIn(page,1),'vendor'],
 ['staff',page=>signIn(page,'portal-staff@example.test'),'profile'],
]) {
 test(`${role} is redirected from customer-only pages and sees only their own portal`,async({page})=>{
  await login(page);
  for (const path of ['/customer/menu.html','/customer/orders.html','/customer/cart.html','/index.html#how','/index.html#orders']) {
   await page.goto(BASE+path);
   await expect(page).toHaveURL(new RegExp(`#${landing}$`));
   const nav=page.getByRole('navigation',{name:'Main navigation'});
   await expect(nav).toBeVisible();
   await expect(nav.getByText('Food Stalls',{exact:true})).toHaveCount(0);
   await expect(nav.getByText('Orders',{exact:true})).toHaveCount(0);
   await expect(page.getByRole('button',{name:'Shopping cart'})).toHaveCount(0);
  }
  const auth=await page.request.get(BASE+'/api/auth/me');
  const {csrfToken}=await auth.json();
  const jwt=await page.request.post(BASE+'/api/auth/token',{headers:{'X-CSRF-Token':csrfToken}});
  const {accessToken}=await jwt.json();
  const orders=await page.request.get(BASE+'/customer-orders',{headers:{Authorization:`Bearer ${accessToken}`}});
  expect(orders.status()).toBe(403);
 });
}
test('admin is redirected from customer pages to the admin dashboard', async ({ page }) => {
  const { accessToken } = await signIn(page, 'portal-admin@example.test');
  for (const route of ['/customer/menu.html', '/customer/orders.html', '/customer/cart.html']) {
    await page.goto(BASE + route);
    await expect(page).toHaveURL(/\/admin\.html#overview$/);
    await expect(page.getByRole('heading', { name: 'Admin Dashboard' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Admin sections' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Shopping cart' })).toHaveCount(0);
  }
  const orders = await page.request.get(BASE + '/customer-orders', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  expect(orders.status()).toBe(403);
});
test('customer cannot open a vendor management page by changing the URL',async({page})=>{
 await customer(page);await page.goto(BASE+'/vendor/home.html?vendorId=1');
 await expect(page.getByRole('heading',{name:'CRAVING FOR SMTH?'})).toBeVisible();
 await expect(page.locator('#vendorStallName')).toHaveCount(0);
});
test('guest cannot open private orders or vendor pages',async({page})=>{
 for (const route of ['/customer/orders.html','/vendor/home.html?vendorId=1','/makan-app/pickup-qr.html']) {
  await page.goto(BASE+route);await expect(page.locator('#loginForm')).toBeVisible();
 }
});
test('customer order history recovers with only a valid cookie and no browser token',async({page})=>{
 await customer(page);await page.goto(BASE+'/customer/orders.html');
 await page.evaluate(()=>localStorage.removeItem('token'));await page.reload();
 await expect(page.locator('#orders-loading')).toBeHidden();
 await expect(page.locator('#orders-error')).toBeHidden();
 await expect.poll(()=>page.evaluate(()=>!!localStorage.getItem('token'))).toBe(true);
});
