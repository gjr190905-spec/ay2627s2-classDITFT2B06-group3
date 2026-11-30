/* ─────────────────────────────────────────────────────────
   Vendor reviews page
   - GET /api/reviews/vendor returns the approved reviews for the stall
     in the signed-in vendor's server session (no customer details).
   - Shows the average rating, a 5→1 breakdown and the review list,
     with rating filters and sorting done in the browser.
   ───────────────────────────────────────────────────────── */

const state = {
  reviews: [],
  filter: 'all',
  sort: 'newest',
  loading: false,
};

const el = {};

const dateFormat = new Intl.DateTimeFormat('en-SG', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Singapore',
});

/* ── API ────────────────────────────────────────────────── */

async function fetchReviews() {
  const response = await fetch('/api/reviews/vendor', {
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return Array.isArray(body.reviews) ? body.reviews : [];
}

/* ── Helpers ────────────────────────────────────────────── */

function clampRating(value) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 0;
}

function starsText(rating) {
  const full = clampRating(rating);
  return '★'.repeat(full) + '☆'.repeat(5 - full);
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : dateFormat.format(date);
}

function hasComment(review) {
  return typeof review.comment === 'string' && review.comment.trim() !== '';
}

/* ── Rendering ──────────────────────────────────────────── */

function renderSummary() {
  const total = state.reviews.length;
  const counts = [0, 0, 0, 0, 0, 0];
  let sum = 0;
  state.reviews.forEach((review) => {
    const r = clampRating(review.rating);
    counts[r] += 1;
    sum += r;
  });

  const average = total ? sum / total : 0;
  el.averageValue.textContent = total ? average.toFixed(1) : '–';
  el.averageStars.textContent = total ? starsText(average) : '☆☆☆☆☆';
  el.reviewCount.textContent =
    total === 1 ? 'Based on 1 approved review' : `Based on ${total} approved reviews`;

  el.ratingBars.replaceChildren();
  for (let star = 5; star >= 1; star -= 1) {
    const share = total ? counts[star] / total : 0;
    const li = document.createElement('li');
    li.className = 'vr-bar';

    const label = document.createElement('span');
    label.className = 'vr-bar__label';
    label.textContent = `${star} ★`;

    const track = document.createElement('span');
    track.className = 'vr-bar__track';
    const fill = document.createElement('span');
    fill.className = 'vr-bar__fill';
    fill.style.width = `${Math.round(share * 100)}%`;
    track.append(fill);

    const count = document.createElement('span');
    count.className = 'vr-bar__count';
    count.textContent = String(counts[star]);

    li.setAttribute('aria-label', `${star} stars: ${counts[star]} reviews`);
    li.append(label, track, count);
    el.ratingBars.append(li);
  }
}

function visibleReviews() {
  let list = state.reviews.slice();
  if (state.filter === 'comments') list = list.filter(hasComment);
  else if (state.filter !== 'all') {
    const want = Number(state.filter);
    list = list.filter((review) => clampRating(review.rating) === want);
  }

  const time = (review) => new Date(review.createdAt).getTime() || 0;
  if (state.sort === 'highest') list.sort((a, b) => b.rating - a.rating || time(b) - time(a));
  else if (state.sort === 'lowest') list.sort((a, b) => a.rating - b.rating || time(b) - time(a));
  else list.sort((a, b) => time(b) - time(a));
  return list;
}

function renderList() {
  const list = visibleReviews();
  el.list.replaceChildren();

  list.forEach((review) => {
    const node = document.importNode(el.template, true);
    const rating = clampRating(review.rating);
    node.querySelector('.vr-stars').textContent = starsText(rating);
    node.querySelector('.vr-review__rating').textContent = `${rating} out of 5 stars`;
    const time = node.querySelector('.vr-review__date');
    time.textContent = formatDate(review.createdAt);
    if (review.createdAt) time.dateTime = String(review.createdAt);
    const comment = node.querySelector('.vr-review__comment');
    if (hasComment(review)) comment.textContent = review.comment.trim();
    else {
      comment.textContent = 'No written comment.';
      comment.classList.add('is-empty');
    }
    el.list.append(node);
  });

  const nothing = list.length === 0;
  el.empty.hidden = !nothing || !el.error.hidden;
  if (nothing) {
    const filtered = state.reviews.length > 0;
    el.emptyTitle.textContent = filtered ? 'No reviews match this filter' : 'No reviews yet';
    el.emptyText.textContent = filtered
      ? 'Try another rating, or show all reviews.'
      : 'Approved reviews from your customers will appear here.';
  }
}

function setFilter(filter) {
  state.filter = filter;
  el.filters.querySelectorAll('[data-filter]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
  });
  renderList();
}

function showSignedOut() {
  el.content.hidden = true;
  el.hero.hidden = true;
  el.signedOut.hidden = false;
}

async function load() {
  if (state.loading) return;
  state.loading = true;
  el.refresh.disabled = true;
  el.error.hidden = true;
  try {
    state.reviews = await fetchReviews();
    renderSummary();
    renderList();
  } catch (error) {
    if (error.status === 401) {
      showSignedOut();
      return;
    }
    state.reviews = [];
    renderSummary();
    el.reviewCount.textContent = 'Reviews unavailable';
    el.error.textContent =
      error.status === 403
        ? 'Review list unavailable: an assigned vendor account is required.'
        : `Couldn't load your reviews. ${error.message}`;
    el.error.hidden = false;
    renderList();
  } finally {
    state.loading = false;
    el.refresh.disabled = false;
  }
}

/* ── Start-up ───────────────────────────────────────────── */

function cacheElements() {
  const byId = (id) => document.getElementById(id);
  Object.assign(el, {
    hero: document.querySelector('.vr-hero'),
    content: byId('reviewsContent'),
    signedOut: byId('signedOutPanel'),
    averageValue: byId('averageValue'),
    averageStars: byId('averageStars'),
    reviewCount: byId('reviewCount'),
    ratingBars: byId('ratingBars'),
    sort: byId('sortSelect'),
    refresh: byId('refreshButton'),
    filters: byId('filterGroup'),
    error: byId('reviewsError'),
    list: byId('reviewList'),
    empty: byId('reviewsEmpty'),
    emptyTitle: byId('emptyTitle'),
    emptyText: byId('emptyText'),
    template: byId('reviewTemplate').content,
    logout: byId('logoutButton'),
  });
}

function bindEvents() {
  el.filters.addEventListener('click', (event) => {
    const button = event.target.closest('[data-filter]');
    if (button) setFilter(button.dataset.filter);
  });
  el.sort.addEventListener('change', () => {
    state.sort = el.sort.value;
    renderList();
  });
  el.refresh.addEventListener('click', load);
  el.logout.addEventListener('click', () => {
    if (window.VendorShell) window.VendorShell.signOut();
    else window.location.assign('/index.html#login');
  });
}

async function init() {
  cacheElements();
  bindEvents();
  const user = window.VendorShell ? await window.VendorShell.ready : null;
  if (!user || user.role !== 'vendor') {
    showSignedOut();
    return;
  }
  load();
}

document.addEventListener('DOMContentLoaded', init);
