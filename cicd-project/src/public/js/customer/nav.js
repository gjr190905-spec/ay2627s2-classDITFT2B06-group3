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

function requireCustomerAuth() {
  if (!hasValidToken()) {
    window.location.replace(LOGIN_PAGE);
    throw new Error('Redirecting to login.');
  }
}

function enforceRouteGuard() {
  if (!hasValidToken() && PROTECTED_PAGES.includes(currentPage())) {
    window.location.replace(LOGIN_PAGE);
  }
}

window.addEventListener('popstate', () => {
  enforceRouteGuard();
  if (!window.location.hash) renderNav();
});

window.addEventListener('pageshow', (event) => {
  if (!event.persisted) return;
  enforceRouteGuard();
  renderNav();
});

window.addEventListener('storage', (event) => {
  if (event.key === TOKEN_KEY) {
    enforceRouteGuard();
    renderNav();
  } else if (event.key === CART_KEY) {
    refreshCartBadge();
  }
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
    signed = !isSignedOutLocked() && (!!mlNavUser || hasValidToken()),
    count = getCartCount();
  const active = (p) => (p ? ' aria-current="page"' : '');
  return `<a class="skip-link" href="#main">Skip to main content</a>
  <div class="ml-topbar">MADE FOR SP STUDENTS &amp; STAFF <span>|</span> ORDER TOGETHER, SAVE MORE <span>|</span> COLLECT AT YOUR CAMPUS CANTEEN</div>
  <header class="ml-header"><div class="ml-header-inner">
  <a class="ml-brand" href="/index.html" aria-label="Makan Liao homepage"><img src="/makan-app/makan-liao-logo.png" alt="Makan Liao?" /></a>
  <nav class="ml-links" id="ml-main-links" aria-label="Main navigation">
  <a href="/index.html">Home</a><a href="/customer/menu.html"${active(['menu.html', 'stall-menu.html'].includes(page))}>Food Stalls</a><a href="/index.html#how">How It Works</a><a href="/customer/orders.html"${active(page === 'orders.html')}>Orders</a><a href="/customer/faq.html"${active(page === 'faq.html')}>FAQ</a>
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

async function mlNavRequest(url, method = 'GET') {
  const headers = { Accept: 'application/json' };
  const token = localStorage.getItem(TOKEN_KEY);
  if (token && url.startsWith('/api/activity-notifications'))
    headers.Authorization = `Bearer ${token}`;
  if (method !== 'GET') {
    headers['Content-Type'] = 'application/json';
    if (mlNavCsrf) headers['X-CSRF-Token'] = mlNavCsrf;
  }
  const response = await fetch(url, {
    method,
    headers,
    credentials: 'same-origin',
    ...(method === 'GET' ? {} : { body: '{}' }),
  });
  if (!response.ok) {
    const err = new Error(`Request failed (${response.status})`);
    err.status = response.status;
    throw err;
  }
  return response.json();
}

// ── 4. Auth: session sync + backend validation ───────────
async function syncAuthWithBackend() {
  if (!hasValidToken()) {
    localStorage.removeItem(TOKEN_KEY);
    return;
  }
  if (!window.MakanLiveBridge?.request) return;
  try {
    const res = await window.MakanLiveBridge.request('/api/auth/me', { method: 'GET' });
    if (!res?.user || !hasValidToken()) {
      localStorage.removeItem(TOKEN_KEY);
      renderNav();
    }
  } catch {}
}

async function mlNavSession() {
  if (isSignedOutLocked()) {
    const wasShowingUser = !!mlNavUser;
    mlNavUser = null;
    if (wasShowingUser) renderNav();
    return;
  }
  try {
    const data = await mlNavRequest('/api/auth/me');
    const previous = !!mlNavUser;
    mlNavUser = data.user || null;
    mlNavCsrf = data.csrfToken || null;

    if (mlNavUser && !hasValidToken()) {
      try {
        const auth = await mlNavRequest('/api/auth/token', 'POST');
        if (auth.accessToken) localStorage.setItem(TOKEN_KEY, auth.accessToken);
      } catch {
      }
    }

    if (previous !== !!mlNavUser || (mlNavUser && !document.getElementById('ml-avatar')))
      renderNav();
    if (!mlNavUser) return;

    const name = mlNavUser.displayName || mlNavUser.name || 'My Profile';
    const avatar = document.getElementById('ml-avatar'),
      username = document.getElementById('ml-username');
    if (username) username.textContent = name.split(' ')[0];
    if (avatar) {
      avatar.textContent = name.charAt(0).toUpperCase();
      try {
        const profile = await mlNavRequest('/api/profile');
        const src = profile.user?.avatarUrl || profile.profile?.avatarUrl || profile.avatarUrl;
        if (typeof src === 'string' && src.startsWith('/api/profile/avatar?v=')) {
          const img = document.createElement('img');
          img.src = src;
          img.alt = '';
          avatar.replaceChildren(img);
        }
      } catch {
        /* initial remains */
      }
    }
    await mlNavRefreshNotes();
  } catch (err) {
    if (err && err.status === 401) {
      // Backend says we're not signed in: believe it.
      mlNavUser = null;
      mlNavCsrf = null;
      try {
        localStorage.removeItem(TOKEN_KEY);
      } catch {}
      renderNav();
      enforceRouteGuard();
    }
    /* any other error: retain existing navigation during server failure */
  }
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
enforceRouteGuard();
renderNav();
mlNavSession();
syncAuthWithBackend();
setInterval(mlNavRefreshNotes, 4000);
window.addEventListener('pageshow', mlNavSession);
