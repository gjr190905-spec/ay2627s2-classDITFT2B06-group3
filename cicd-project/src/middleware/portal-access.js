const roleHome = user => user?.role === 'vendor' ? '/index.html#vendor' :
  user?.role === 'admin' ? '/index.html#admin' : user?.role === 'staff' ? '/index.html#profile' :
  user?.role === 'customer' ? '/index.html' : '/index.html#login';

function portalAccess(req, res, next) {
  if (!['GET', 'HEAD'].includes(req.method)) return next();
  let route;
  try { route = decodeURIComponent(req.path).replace(/\\/g, '/').toLowerCase(); }
  catch { return res.status(400).end(); }
  // Match actual static HTML routes, including directory aliases.
  route = require('node:path').posix.normalize(route);
  const vendorPage = /^\/vendor(?:\/|$)/.test(route) && (route.endsWith('.html') || route.endsWith('/') || route === '/vendor');
  const customerPage = /^\/customer(?:\/|$)/.test(route) && (route.endsWith('.html') || route.endsWith('/') || route === '/customer');
  const pickupPage = route === '/makan-app/pickup-qr.html';
  if (!vendorPage && !customerPage && !pickupPage) return next();
  res.set('Cache-Control', 'no-store');
  const user = req.user;
  if (vendorPage) {
    if (user?.role !== 'vendor' || !Number.isSafeInteger(user.stallId) || user.stallId <= 0) return res.redirect(302, roleHome(user));
    // Query parameters can neither choose nor override a vendor's assigned stall.
    return next();
  }
  const publicBrowse = customerPage && ['/customer/menu.html', '/customer/stall-menu.html'].includes(route);
  if (user?.role === 'customer' || (!user && publicBrowse)) return next();
  return res.redirect(302, roleHome(user));
}
module.exports = { portalAccess, roleHome };
