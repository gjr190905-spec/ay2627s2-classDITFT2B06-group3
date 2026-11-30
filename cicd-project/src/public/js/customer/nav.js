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
  return !!mlNavUser && mlNavUser.role==='customer' && enforceRouteGuard();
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
  <a href="/index.html">Home</a><a href="/customer/menu.html"${active(['menu.html', 'stall-menu.html'].includes(page))}>Food Stalls</a><a href="/index.html#how">How It Works</a>${signed?`<a href="/customer/orders.html"${active(page === 'orders.html')}>Orders</a>`:''}<a href="/customer/faq.html"${active(page === 'faq.html')}>FAQ</a>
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
  mlSessionPromise=(async()=>{
    try {
      const data=await mlNavRequest('/api/auth/me');
      mlNavUser=data.user||null;
      mlNavCsrf=data.csrfToken||null;
      if(mlNavUser) localStorage.removeItem(SIGNED_OUT_KEY);
      if (!mlNavUser) localStorage.removeItem(TOKEN_KEY);
      if (!enforceRouteGuard()) return false;
      if (mlNavUser && !hasValidToken()) await mlRefreshBearer();
      renderNav();
      if (!mlNavUser) return true;
      const name=mlNavUser.displayName||mlNavUser.name||'My Profile';
      const avatar=document.getElementById('ml-avatar'), username=document.getElementById('ml-username');
      if(username) username.textContent=name.split(' ')[0];
      if(avatar) {
        avatar.textContent=name.charAt(0).toUpperCase();
        try {
          const profile=await mlNavRequest('/api/profile');
          const src=profile.user?.avatarUrl;
          if(typeof src==='string'&&src.startsWith('/api/profile/avatar?v=')) {
            const img=document.createElement('img');img.src=src;img.alt='';avatar.replaceChildren(img);
          }
        } catch {}
      }
      void mlNavRefreshNotes();
      return true;
    } catch(error) {
      // A network/server failure is not proof of authentication; do not unlock private pages.
      mlNavUser=null;mlNavCsrf=null;renderNav();
      if(PROTECTED_PAGES.includes(currentPage())) {
        document.querySelector('main')?.setAttribute('inert','');
        document.getElementById('site-nav-mount')?.insertAdjacentHTML('afterend','<p role="alert">Could not verify your session. Refresh to try again.</p>');
      }
      return false;
    }
  })().finally(()=>{mlSessionPromise=null;});
  return mlSessionPromise;
}
async function mlCustomerFetch(path, options={}) {
  if (!await requireCustomerAuth()) throw new Error('Customer session required.');
  const token = await mlRefreshBearer();
  const headers = new Headers(options.headers||{});
  headers.set('Authorization',`Bearer ${token}`);
  if(mlNavCsrf) headers.set('X-CSRF-Token',mlNavCsrf);
  return fetch(path,{...options,headers,credentials:'same-origin',cache:'no-store'});
}

function mlNoteVisual(eventType) {
  const e=String(eventType||'');
  if(e==='REVIEW_RELEASED')return ['red','<path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>'];
  if(e.startsWith('REVIEW_'))return [e==='REVIEW_MODERATED'?'red':'amber','<path d="M4 4h16v12H9l-5 4zM8 8h8M8 12h5"/>'];
  if(e.startsWith('STALL_'))return ['amber','<path d="M3 10h18l-2-6H5zM5 10v11h14V10M9 21v-7h6v7"/>'];
  if(e.endsWith('_CANCELLED'))return ['red','<path d="m5 5 14 14M19 5 5 19"/>'];
  if(e.endsWith('_READY'))return ['amber','<path d="M3 17h18M5 17a7 7 0 0 1 14 0M12 8V6M2 20h20"/>'];
  if(e.endsWith('_PREPARING'))return ['amber','<path d="M3 10h18v4a9 9 0 0 1-18 0v-4ZM2 10h20M9 6c-2-2 2-3 0-5m6 5c-2-2 2-3 0-5"/>'];
  if(e==='ORDER_RECEIVED')return ['amber','<path d="M4 8h16l-1.3 13H5.3L4 8ZM9 9V6a3 3 0 0 1 6 0v3"/>'];
  return ['green','<path d="M5 3h14v18l-4-2-3 2-3-2-4 2V3ZM8 8h8M8 12h8M8 16h5"/>'];
}
async function mlNavRefreshNotes() {
  const panel = document.getElementById('ml-inbox'),
    badge = document.getElementById('ml-unread');
  if (!panel || !badge || mlNavNotesBusy || document.hidden) return;
  mlNavNotesBusy = true;
  try {
    const owner=mlNavUser?.id;
    const data = await mlNavRequest('/api/activity-notifications');
    if(!panel.isConnected||mlNavUser?.id!==owner)return;
    const count = Number(data.unreadCount) || 0;
    badge.textContent = count ? String(count) : '';
    badge.hidden = !count;
    const heading = document.createElement('strong');
    heading.textContent = 'Notifications';
    const notes = Array.isArray(data.notifications) ? data.notifications.slice(0,5) : [];
    const snapshot=JSON.stringify(notes);
    if(panel.dataset.noteSnapshot===snapshot)return;
    panel.dataset.noteSnapshot=snapshot;
    panel.replaceChildren(heading);
    if (!notes.length) {
      const empty = document.createElement('p');
      empty.textContent = 'No notifications yet.';
      panel.append(empty);
    }
    for (const note of notes) {
      const article = document.createElement('article');
      article.className = 'ml-premium-note'+(note.readAt ? '' : ' ml-unread');
      const [tone,path]=mlNoteVisual(note.eventType);
      const icon=document.createElement('span');icon.className='ml-note-icon tone-'+tone;icon.innerHTML=mlNavIcon(path);icon.setAttribute('aria-hidden','true');
      const content=document.createElement('div');content.className='ml-note-content';
      const title = document.createElement('strong');
      title.textContent = note.title || 'Notification';
      const message = document.createElement('p');
      message.textContent = note.message || '';
      content.append(title, message);
      if(note.createdAt&&Number.isFinite(new Date(note.createdAt).getTime())){const time=document.createElement('time');time.dateTime=new Date(note.createdAt).toISOString();time.textContent=new Intl.DateTimeFormat('en-SG',{timeZone:'Asia/Singapore',dateStyle:'medium',timeStyle:'short'}).format(new Date(note.createdAt));content.append(time);}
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
              if(b.isConnected)b.disabled=false;
            } catch {
              b.textContent = 'Try again';
              b.disabled = false;
            }
          });
          content.append(b);
        }
      }
      if(note.entityType==='order'&&Number.isSafeInteger(Number(note.entityId))&&Number(note.entityId)>0){const link=document.createElement('a');link.className='ml-note-open';link.href='/customer/orders.html?id='+Number(note.entityId);link.textContent='View order';content.append(link);}
      article.append(icon,content);panel.append(article);
    }
    const all=document.createElement('a');all.className='ml-inbox-all';all.href='/index.html#notifications';all.textContent='View all notifications →';panel.append(all);
  } catch {
    delete panel.dataset.noteSnapshot;
    panel.textContent = 'Notifications unavailable. Try again shortly.';
    const all=document.createElement('a');all.className='ml-inbox-all';all.href='/index.html#notifications';all.textContent='View all notifications →';panel.append(all);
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
renderNav();
mlNavSession();
setInterval(mlNavRefreshNotes, 4000);
window.addEventListener('pageshow', mlNavSession);
