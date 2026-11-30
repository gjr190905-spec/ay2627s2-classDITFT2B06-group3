/* ─────────────────────────────────────────────────────────
   Vendor shell (shared by the vendor pages that use the Vendor Desk header)
   - Bridges the main Makan Liao? login to the vendor pages: reads the
     signed-in account from GET /api/auth/me and stores its stall id in
     sessionStorage "vendorId", which every vendor page already uses.
   - Fills the header user chip and the notification bell badge.
   - Signs out properly (ends the server session, not only this tab).

   Pages wait for it with:  await window.VendorShell.ready;
   ───────────────────────────────────────────────────────── */

(function () {
  const SESSION_KEY = 'vendorId';
  const LOGIN_PAGE = '/index.html#login';

  let csrfToken = null;

  async function fetchMe() {
    try {
      const response = await fetch('/api/auth/me', {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) return null;
      const body = await response.json();
      csrfToken = typeof body.csrfToken === 'string' ? body.csrfToken : null;
      return body.user || null;
    } catch {
      return null;
    }
  }

  function storedVendorId() {
    const id = Number(sessionStorage.getItem(SESSION_KEY));
    return Number.isInteger(id) && id > 0 ? id : null;
  }

  function syncVendorId(user) {
    if (!user || user.role !== 'vendor') return;
    const stallId = Number(user.stallId);
    if (Number.isSafeInteger(stallId) && stallId > 0) {
      // The server session is the source of truth for which stall this is.
      sessionStorage.setItem(SESSION_KEY, String(stallId));
    }
  }

  function firstName(user) {
    const name = String(user?.name || user?.displayName || '').trim();
    return name.split(/\s+/)[0] || 'Vendor';
  }

  /* ── Header avatar: the stall's profile picture, or the first initial ── */
  let avatarInitial = '?';

  function isSafeImageUrl(url) {
    if (typeof url !== 'string' || url.trim() === '') return false;
    if (url.startsWith('/') && !url.startsWith('//')) return true;
    try {
      const { protocol } = new URL(url, window.location.href);
      return protocol === 'https:' || protocol === 'http:' || url.startsWith('data:image/');
    } catch {
      return false;
    }
  }

  function showAvatarInitial() {
    document.querySelectorAll('[data-shell-avatar]').forEach((node) => {
      node.classList.remove('has-photo');
      node.textContent = avatarInitial;
    });
  }

  function showAvatarPhoto(url) {
    if (!isSafeImageUrl(url)) {
      showAvatarInitial();
      return;
    }
    document.querySelectorAll('[data-shell-avatar]').forEach((node) => {
      const current = node.querySelector('img');
      if (current && current.getAttribute('src') === url) return;
      const img = new Image();
      img.alt = '';
      img.onload = () => {
        node.replaceChildren(img);
        node.classList.add('has-photo');
      };
      img.onerror = showAvatarInitial;
      img.src = url;
    });
  }

  async function loadAvatarPhoto(vendorId) {
    if (!vendorId) return;
    try {
      const response = await fetch(`/vendors/${vendorId}`, { cache: 'no-store' });
      if (!response.ok) return;
      const vendor = await response.json();
      if (vendor.logoUrl) showAvatarPhoto(vendor.logoUrl);
    } catch {
      /* Keep the initial. */
    }
  }

  // Pages that show the stall logo (home hero, profile page) update #vendorLogo
  // when it changes; mirror it so a new profile picture appears in the header at once.
  function followPageLogo() {
    const logo = document.getElementById('vendorLogo');
    if (!logo) return;
    const sync = () => {
      const src = logo.getAttribute('src');
      if (src && !logo.hidden) showAvatarPhoto(src);
      else if (logo.hidden && document.getElementById('vendorLogoFallback')?.hidden === false) {
        showAvatarInitial();
      }
    };
    new MutationObserver(sync).observe(logo, { attributes: true, attributeFilter: ['src', 'hidden'] });
    logo.addEventListener('load', sync);
  }

  function renderUser(user) {
    const name = firstName(user);
    document.querySelectorAll('[data-shell-user-name]').forEach((node) => {
      node.textContent = name;
    });
    avatarInitial = name.charAt(0).toUpperCase();
    document.querySelectorAll('[data-shell-avatar]:not(.has-photo)').forEach((node) => {
      node.textContent = avatarInitial;
    });
  }

  async function renderBell(vendorId) {
    const badges = document.querySelectorAll('[data-shell-bell-badge]');
    if (!badges.length || !vendorId) return;
    try {
      const response = await fetch('/api/activity-notifications', { credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' } });
      if (!response.ok) return;
      const { unreadCount } = await response.json();
      const count = Number(unreadCount) || 0;
      badges.forEach((badge) => {
        badge.hidden = count === 0;
        badge.textContent = count > 99 ? '99+' : String(count);
      });
    } catch {
      /* The badge is a nice-to-have; leave it hidden. */
    }
  }

  async function signOut() {
    try {
      if (!csrfToken) await fetchMe();
      if (csrfToken) {
        await fetch('/api/auth/logout', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
          body: '{}',
        });
      }
    } catch {
      /* Still clear this browser's copy below. */
    }
    try {
      sessionStorage.removeItem(SESSION_KEY);
      localStorage.removeItem('token');
      localStorage.setItem('ml_signed_out', '1');
    } catch {
      /* Storage can be unavailable in private modes. */
    }
    window.location.assign(LOGIN_PAGE);
  }

  // Account tools use the shared portal; stall management keeps its own pages.
  document.querySelectorAll('.vd-nav a[href="./profile.html"], .vd-user[href="./profile.html"]').forEach(link => {
    link.setAttribute('href', '/index.html#profile');
    link.removeAttribute('aria-current');
  });
  document.querySelectorAll('.vd-bell[href="./settings.html"]').forEach(link => {
    link.setAttribute('href', '/index.html#notifications');
  });

  // Reuse the shared guide from every standalone vendor page, without changing its tabs.
  document.querySelectorAll('.vd-nav').forEach(nav => {
    if (nav.querySelector('a[href="/index.html#how"]')) return;
    const link = document.createElement('a');
    link.className = 'vd-nav__link';
    link.href = '/index.html#how';
    link.textContent = 'How It Works';
    nav.append(link);
  });
  // Keep the same campaign strip and destinations as the account portal.
  document.querySelectorAll('.vd-header').forEach(header => {
    if (!header.querySelector('.vd-topbar')) {
      const strip = document.createElement('div');
      strip.className = 'vd-topbar';
      strip.innerHTML = 'MADE FOR SP STUDENTS &amp; STAFF <span>|</span> ORDER TOGETHER, SAVE MORE <span>|</span> COLLECT AT YOUR CAMPUS CANTEEN';
      header.prepend(strip);
    }
  });
  document.querySelectorAll('.vd-nav').forEach(nav => {
    const desk = nav.querySelector('a[href="./home.html"]');
    if (!desk) return;
    if (!nav.querySelector('a[href="./dashboard.html"]')) {
      const orders = document.createElement('a');
      orders.className = 'vd-nav__link';
      orders.href = './dashboard.html';
      orders.textContent = 'Stall Orders';
      desk.after(orders);
    }
    const path = window.location.pathname;
    const active = path.endsWith('/reviews.html') ? './reviews.html'
      : path.endsWith('/dashboard.html') ? './dashboard.html' : './home.html';
    nav.querySelectorAll('a').forEach(link => {
      if (link.getAttribute('href') === active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  });
  followPageLogo();

  // On phones the tab row scrolls sideways: bring the current tab into view.
  const tabRow = document.querySelector('.vd-tabs');
  const currentTab = tabRow && tabRow.querySelector('[aria-current="page"]');
  if (currentTab && tabRow.scrollWidth > tabRow.clientWidth) {
    tabRow.scrollLeft = currentTab.offsetLeft - (tabRow.clientWidth - currentTab.offsetWidth) / 2;
  }

  // Sign-out buttons on pages whose own script doesn't handle it.
  document.querySelectorAll('[data-shell-signout]').forEach((button) => {
    button.addEventListener('click', signOut);
  });

  const ready = (async () => {
    const hadVendorId = storedVendorId() !== null;
    const user = await fetchMe();
    syncVendorId(user);
    // Pages read the stall id once at start-up. If this tab was opened
    // directly (no id stored yet), reload once now that it is known.
    // Pages that wait for VendorShell.ready mark themselves with data-shell-waits.
    if (!hadVendorId && storedVendorId() !== null && !document.body.hasAttribute('data-shell-waits')) {
      window.location.reload();
      return new Promise(() => {});
    }
    if (user) renderUser(user);
    renderBell(storedVendorId());
    loadAvatarPhoto(storedVendorId());
    return user;
  })();

  window.VendorShell = { ready, signOut, storedVendorId };
})();
