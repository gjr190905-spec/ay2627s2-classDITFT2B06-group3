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
    if (localStorage.getItem(TOKEN_KEY)) {
      localStorage.removeItem(SIGNED_OUT_KEY);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function hasValidToken() {
  if (isSignedOutLocked()) return false;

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
  const page       = currentPage();
  const hasToken   = hasValidToken();
  const cartCount  = getCartCount();

  const stallsActive = page === 'menu.html'   ? ' aria-current="page"' : '';
  const ordersActive = page === 'orders.html' ? ' aria-current="page"' : '';

  return `
    <a class="skip-link" href="#main">Skip to main content</a>

    <p class="promo-bar">MADE FOR SP STUDENTS &amp; STAFF &nbsp;|&nbsp; ORDER TOGETHER, SAVE MORE &nbsp;|&nbsp; COLLECT AT YOUR CAMPUS CANTEEN</p>

    <header class="site-header">
      <a class="brand" href="/index.html">
        <img class="brand__logo" src="/images/brand/makan-liao-logo.png" alt="Makan Liao" width="120" height="48" />
      </a>

      <nav class="site-nav" aria-label="Main">
        <ul class="site-nav__list">
          <li><a href="/index.html">Home</a></li>
          <li><a href="menu.html"${stallsActive}>Food stalls</a></li>
          <li><a href="/index.html#how">How It Works</a></li>
          ${hasToken ? `<li><a href="orders.html"${ordersActive}>My orders</a></li>` : ''}
          ${hasToken ? `<li><a href="faq.html">FAQ</a></li>` : ''}
          ${hasToken ? `<li>
            <a href="cart.html" aria-label="Cart, ${cartCount} item${cartCount !== 1 ? 's' : ''}">
              <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24"
                   fill="none" stroke="currentColor" stroke-width="1.8"
                   stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/>
                <line x1="3" y1="6" x2="21" y2="6"/>
                <path d="M16 10a4 4 0 0 1-8 0"/>
              </svg>
              <span class="cart-badge" id="cart-count" aria-live="polite">${cartCount}</span>
            </a>
          </li>` : ''}
        </ul>
      </nav>

      <div class="site-user">
          ${hasToken
            ? `<button type="button" class="button button--outline" id="sign-out">Sign out</button>`
            : `<a class="button button--outline" href="/index.html#login">Sign in</a>
              <a class="button button--primary" href="/index.html#signup">Sign up</a>`
          }
      </div>
    </header>`;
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
  try {
    localStorage.setItem(SIGNED_OUT_KEY, '1');
  } catch {}
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(CART_KEY);
  mlNavUser = null;
  try {
    if (window.MakanLiveBridge?.request) {
      await window.MakanLiveBridge.request('/api/auth/logout', { method: 'POST' });
    } else {
      let csrf = mlNavCsrf;
      if (!csrf) {
        try {
          csrf = (await mlNavRequest('/api/auth/me')).csrfToken || null;
        } catch {}
      }
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
        },
        body: '{}',
      });
    }
  } catch {
  } finally {
    window.location.href = LOGIN_PAGE;
  }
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
