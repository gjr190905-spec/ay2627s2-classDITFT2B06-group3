// ── 1. Constants ─────────────────────────────────────────
const TOKEN_KEY = 'token';
const CART_KEY = 'cart';
const LOGIN_PAGE = '/index.html#login';
const SIGNED_OUT_KEY = 'ml_signed_out';

const PROTECTED_PAGES = ['orders.html', 'cart.html', 'checkout.html'];

// ── 2. Route Guard ───────────────────────────────────────
function currentPage() {
  return window.location.pathname.split('/').pop() || 'index.html';
}

function isSignedOutLocked() {
  try {
    if (localStorage.getItem(SIGNED_OUT_KEY) !== '1') return false;
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return true;
    // If there's a valid token, the user logged back in — clear the lock
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (typeof payload.exp === 'number' && payload.exp < Date.now() / 1000) return true;
    localStorage.removeItem(SIGNED_OUT_KEY);
    return false;
  } catch {
    return false;
  }
}
function hasValidToken() {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) return false;

  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (typeof payload.exp === 'number' && payload.exp < Date.now() / 1000) {
      setTimeout(() => {
        try {
          localStorage.removeItem(TOKEN_KEY);
        } catch {}
      }, 0);
      return false;
    }
    return true;
  } catch {
    setTimeout(() => {
      try {
        localStorage.removeItem(TOKEN_KEY);
      } catch {}
    }, 0);
    return false;
  }
}

function portalFor(user) {
  return user?.role==='vendor'?'/index.html#vendor':user?.role==='admin'?'/index.html#admin':user?.role==='staff'?'/index.html#profile':LOGIN_PAGE;
}
function enforceRouteGuard() {
  if (mlNavUser && mlNavUser.role!=='customer') { window.location.replace(portalFor(mlNavUser)); return false; }
  if (!mlNavUser && PROTECTED_PAGES.includes(currentPage())) { window.location.replace(LOGIN_PAGE); return false; }
  return true;
}
async function requireCustomerAuth() {
  await mlNavSession();
  return mlNavUser?.role === 'customer';
}

window.addEventListener('popstate',()=>{void mlNavSession();});
window.addEventListener('storage',event=>{
  if(event.key===TOKEN_KEY||event.key===SIGNED_OUT_KEY) void mlNavSession();
  if(event.key===CART_KEY) refreshCartBadge();
});

// ── 3. Nav HTML ──────────────────────────────────────────
function getCartCount() {
  try {
    const stored = JSON.parse(localStorage.getItem(CART_KEY));
    if (!stored || !Array.isArray(stored.items)) return 0;
    return stored.items.reduce((sum, line) => sum + (line.quantity ?? 1), 0);
  } catch {
    return 0;
  }
}

let mlNavUser = null;
let mlNavCsrf = null;
let mlNavNotesBusy = false;
const mlNavIcon = (d) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

function buildNavHTML() {
  const page = currentPage(),
    signed = mlNavUser?.role === 'customer',
    count = getCartCount();
  const active = (p) => (p ? ' aria-current="page"' : '');
  return `<a class="skip-link" href="#main">Skip to main content</a>
  <div class="ml-topbar">MADE FOR SP STUDENTS &amp; STAFF <span>|</span> ORDER TOGETHER, SAVE MORE <span>|</span> COLLECT AT YOUR CAMPUS CANTEEN</div>
  <header class="ml-header"><div class="ml-header-inner">
  <a class="ml-brand" href="/index.html" aria-label="Makan Liao homepage"><img src="/makan-app/makan-liao-logo.png" alt="Makan Liao?" /></a>
  <nav class="ml-links" id="ml-main-links" aria-label="Main navigation">
  <a href="/index.html">Home</a><a href="/customer/menu.html"${active(['menu.html', 'stall-menu.html'].includes(page))}>Food Stalls</a><a href="/index.html#how">How It Works</a>${signed?`<a href="/customer/orders.html"${active(page === 'orders.html')}>Orders</a>`:''}${signed?`<a href="/customer/faq.html"${active(page === 'faq.html')}>FAQ</a>`:''}
  ${signed ? '' : '<a class="ml-mobile-auth" href="/index.html#login">Sign In</a><a class="ml-mobile-auth" href="/index.html#signup">Sign Up</a>'}</nav>
  <div class="ml-actions">${
    signed
      ? `<button type="button" class="ml-icon" id="ml-bell" aria-label="Pickup notifications" aria-expanded="false" aria-controls="ml-inbox">${mlNavIcon('<path d="M5 17h14l-2-3V9a5 5 0 0 0-10 0v5zM10 20a2 2 0 0 0 4 0"/>')}<span id="ml-unread" class="ml-badge" hidden></span></button><section id="ml-inbox" aria-label="Notifications" hidden></section>
  <a class="ml-icon" href="/customer/cart.html" aria-label="Cart, ${count} items">${mlNavIcon('<path d="m5 11 2 9h10l2-9H5ZM9 11l3-7 3 7M4 11h16M9 15v2m6-2v2"/>')}<span class="ml-badge" id="cart-count" aria-live="polite">${count}</span></a>
  <a class="ml-avatar-btn" href="/index.html#profile" title="My profile" aria-label="My profile"><span class="ml-avatar" id="ml-avatar">?</span><span id="ml-username">My Profile</span></a>
  <button type="button" class="button button--outline" id="sign-out">Sign out</button>`
      : `<a class="button button--outline" href="/index.html#login">Sign in</a><a class="button button--primary" href="/index.html#signup">Sign up</a>`
  }
  <button type="button" class="ml-icon ml-mobile" id="ml-toggle" aria-label="Toggle menu" aria-expanded="false" aria-controls="ml-main-links">${mlNavIcon('<path d="M4 6h16M4 12h16M4 18h16"/>')}</button></div></div></header>`;
}

// ── 4. Auth: session sync + backend validation ───────────
let mlSessionPromise = null;
async function mlRefreshBearer() {
  if (!mlNavUser || !mlNavCsrf) return null;
  const auth = await mlNavRequest('/api/auth/token','POST');
  if (!auth.accessToken) throw new Error('Server did not issue a token.');
  localStorage.setItem(TOKEN_KEY,auth.accessToken);
  return auth.accessToken;
}
function mlNavSession() {
  if (mlSessionPromise) return mlSessionPromise;
  mlSessionPromise = (async () => {
    let data;
    try {
      data = await mlNavRequest('/api/auth/me');
    } catch (error) {
      console.error('Session check failed:', error);
      mlNavUser = null;
      mlNavCsrf = null;
      renderNav();
      if (PROTECTED_PAGES.includes(currentPage()) && !document.getElementById('ml-session-alert')) {
        document.querySelector('main')?.setAttribute('inert', '');
        document.getElementById('site-nav-mount')?.insertAdjacentHTML(
          'afterend',
          '<p id="ml-session-alert" role="alert">Could not verify your session. Refresh to try again.</p>'
        );
      }
      return false;
    }

    mlNavUser = data.user || null;
    mlNavCsrf = data.csrfToken || null;
    if (!mlNavUser) localStorage.removeItem(TOKEN_KEY);
    if (!enforceRouteGuard()) return false;
    renderNav();
    if (!mlNavUser) return true;

    if (!hasValidToken()) {
      try { await mlRefreshBearer(); } catch (e) { console.error('Token refresh failed:', e); }
    }

    const name = mlNavUser.displayName || mlNavUser.name || 'My Profile';
    const avatar = document.getElementById('ml-avatar');
    const username = document.getElementById('ml-username');
    if (username) username.textContent = name.split(' ')[0];
    if (avatar) {
      avatar.textContent = name.charAt(0).toUpperCase();
      try {
        const profile = await mlNavRequest('/api/profile');
        const src = profile.user?.avatarUrl;
        if (typeof src === 'string' && src.startsWith('/api/profile/avatar?v=')) {
          const img = document.createElement('img');
          img.src = src;
          img.alt = '';
          avatar.replaceChildren(img);
        }
      } catch {}
    }
    void mlNavRefreshNotes();
    return true;
  })().finally(() => { mlSessionPromise = null; });
  return mlSessionPromise;
}
async function mlCustomerFetch(path, options = {}) {
  if (!mlNavUser && !(await requireCustomerAuth())) throw new Error('Customer session required.');
  const token = hasValidToken() ? localStorage.getItem(TOKEN_KEY) : await mlRefreshBearer();
  const headers = new Headers(options.headers || {});
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (mlNavCsrf) headers.set('X-CSRF-Token', mlNavCsrf);
  return fetch(path, { ...options, headers, credentials: 'same-origin', cache: 'no-store' });
}

async function mlNavRefreshNotes() {
  const panel = document.getElementById('ml-inbox'),
    badge = document.getElementById('ml-unread');
  if (!panel || !badge || mlNavNotesBusy || document.hidden) return;
  mlNavNotesBusy = true;
  try {
    const data = await mlNavRequest('/api/activity-notifications');
    const count = Number(data.unreadCount) || 0;
    badge.textContent = count ? String(count) : '';
    badge.hidden = !count;
    const heading = document.createElement('strong');
    heading.textContent = 'Notifications';
    panel.replaceChildren(heading);
    const notes = Array.isArray(data.notifications) ? data.notifications : [];
    if (!notes.length) {
      const empty = document.createElement('p');
      empty.textContent = 'No notifications yet.';
      panel.append(empty);
    }
    for (const note of notes) {
      const article = document.createElement('article');
      article.className = note.readAt ? '' : 'ml-unread';
      const title = document.createElement('strong');
      title.textContent = note.title || 'Notification';
      const message = document.createElement('p');
      message.textContent = note.message || '';
      article.append(title, message);
      if (Number.isSafeInteger(Number(note.id)) && Number(note.id) > 0) {
        for (const action of note.readAt ? ['dismiss'] : ['read', 'dismiss']) {
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = action === 'read' ? 'Mark as read' : 'Dismiss';
          b.addEventListener('click', async () => {
            b.disabled = true;
            try {
              await mlNavRequest(
                `/api/activity-notifications/${Number(note.id)}/${action}`,
                'POST',
              );
              await mlNavRefreshNotes();
            } catch {
              b.textContent = 'Try again';
              b.disabled = false;
            }
          });
          article.append(b);
        }
      }
      panel.append(article);
    }
  } catch {
    panel.textContent = 'Notifications unavailable. Try again shortly.';
    badge.hidden = true;
  } finally {
    mlNavNotesBusy = false;
  }
}

function renderNav() {
  const mount = document.getElementById('site-nav-mount');
  if (!mount) return;
  mount.innerHTML = buildNavHTML();
  const bell = document.getElementById('ml-bell'),
    panel = document.getElementById('ml-inbox');
  bell?.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    bell.setAttribute('aria-expanded', String(!panel.hidden));
    if (!panel.hidden) mlNavRefreshNotes();
  });
  const toggle = document.getElementById('ml-toggle'),
    links = document.getElementById('ml-main-links');
  toggle?.addEventListener('click', () => {
    const open = links.classList.toggle('ml-open');
    toggle.setAttribute('aria-expanded', String(open));
  });
  document.getElementById('sign-out')?.addEventListener('click', handleSignOut);
}

document.addEventListener('click', (e) => {
  const panel = document.getElementById('ml-inbox'),
    bell = document.getElementById('ml-bell');
  if (
    panel &&
    !panel.hidden &&
    !panel.contains(e.target) &&
    e.target !== bell &&
    !bell.contains(e.target)
  ) {
    panel.hidden = true;
    bell.setAttribute('aria-expanded', 'false');
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const panel = document.getElementById('ml-inbox'),
      bell = document.getElementById('ml-bell');
    if (panel && !panel.hidden) {
      panel.hidden = true;
      bell.setAttribute('aria-expanded', 'false');
      bell.focus();
    }
  }
});

function refreshCartBadge() {
  const badge = document.getElementById('cart-count');
  if (!badge) return;
  const count = getCartCount();
  badge.textContent = String(count);
  badge.closest('a')?.setAttribute('aria-label', `Cart, ${count} item${count !== 1 ? 's' : ''}`);
}

// ── 5. Sign-out ──────────────────────────────────────────
async function handleSignOut() {
  let csrf = mlNavCsrf;
  if (!csrf) {
    try { csrf = (await mlNavRequest('/api/auth/me')).csrfToken || null; } catch {}
  }
  try {
    const res = await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
      },
      body: '{}',
    });
    if (!res.ok) console.error('Logout failed with status', res.status);
  } catch (e) {
    console.error('Logout request failed:', e);
  }
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(CART_KEY);
  mlNavUser = null;
  window.location.href = LOGIN_PAGE;
}

// ── 3b. API Request Helper ───────────────────────────────
async function mlNavRequest(path, method = 'GET', body) {
  const token = localStorage.getItem(TOKEN_KEY);
  const headers = {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...(mlNavCsrf ? { 'X-CSRF-Token': mlNavCsrf } : {}),
  };
  const res = await fetch(path, {
    method,
    headers,
    credentials: 'same-origin',
    cache: 'no-store',
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status}`);
  return res.json();
}

// ── 6. Init ──────────────────────────────────────────────
const mlStyle = document.createElement('link');
mlStyle.rel = 'stylesheet';
mlStyle.href = '/customer-styles/shared-navigation.css';
document.head.append(mlStyle);
renderNav();
mlNavSession();
setInterval(mlNavRefreshNotes, 4000);
window.addEventListener('pageshow', mlNavSession);
