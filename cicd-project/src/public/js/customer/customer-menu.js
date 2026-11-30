const PLACEHOLDER_IMAGE = '/makan-app/media/hero-food.webp';

const FALLBACK_DETAILS = {
  'Our Sweet Toast': { cuisine: 'breakfast', blurb: 'Kaya toast, sandwiches, coffee and tea.' },
  'Canopy Greens': { cuisine: 'healthy-bowls', blurb: 'Build-your-own salad bowls and sides.' },
  Foodgonomy: { cuisine: 'dessert', blurb: 'Yogurt cups and parfaits with fresh toppings.' },
  'Japanese Food': { cuisine: 'japanese', blurb: 'Rice bowls, curry and udon.' },
  'Western Food': { cuisine: 'western', blurb: 'Chops, pasta, burgers and sides.' },
  'Hello Handmade Noodles': {
    cuisine: 'noodles',
    blurb: 'Handmade noodles, soups and braised dishes.',
  },
};

const CUISINE_LABELS = {
  breakfast: 'Breakfast',
  'healthy-bowls': 'Healthy bowls',
  dessert: 'Dessert',
  japanese: 'Japanese',
  western: 'Western',
  noodles: 'Noodles',
};

// ── Page elements ────────────────────────────────────────
const courtList = document.getElementById('court-list');
const cuisineList = document.getElementById('cuisine-list');
const stallGrid = document.getElementById('stall-grid');
const stallCount = document.getElementById('stall-count');
const loadingMessage = document.getElementById('stall-loading');
const errorMessage = document.getElementById('stall-error');
const emptyMessage = document.getElementById('stall-empty');
const searchForm = document.getElementById('search-form');
const searchInput = document.getElementById('stall-search');
const resultCourt = document.getElementById('result-court');
const filterSummary = document.getElementById('result-filter-summary');
const cardTemplate = document.getElementById('stall-card-template');

let allStalls = [];
let selectedCourt = null;
let selectedCuisine = 'all';
let searchText = '';

// ── Small helpers ────────────────────────────────────────
function pluralise(count, singular, plural) {
  if (count === 1) {
    return `${count} ${singular}`;
  }
  return `${count} ${plural}`;
}

function setPressed(button, isPressed) {
  button.setAttribute('aria-pressed', String(isPressed));
}

function courtNameFor(courtNumber) {
  return `Food Court ${courtNumber}`;
}

// ── Cart badge ───────────────────────────────────────────

function normaliseStall(raw) {
  const fallback = FALLBACK_DETAILS[raw.name] || {};
  const cuisine = raw.cuisineKey || fallback.cuisine || 'other';

  let itemCount = null;
  const parsedCount = Number(raw.itemCount);
  if (raw.itemCount !== undefined && raw.itemCount !== null && Number.isInteger(parsedCount)) {
    itemCount = parsedCount;
  }

  const imageUrl = window.MakanImages?.getStallImage(raw.name, 400, 240);

  return {
    id: raw.id,
    name: raw.name,
    courtName: raw.foodCourtName || '',
    isActive: raw.isActive !== false && raw.isOpen !== false,
    itemCount,
    cuisine,
    cuisineLabel: CUISINE_LABELS[cuisine] || raw.cuisine || 'Other',
    blurb: raw.description || fallback.blurb || '',
    imagePath: raw.imagePath || imageUrl || PLACEHOLDER_IMAGE,
  };
}

// The server owns search/filter matching; the browser only renders results.
function courtValue(button) {
  const key = button.dataset.court;
  return key === 'all' ? '' : /^\d+$/.test(key) ? courtNameFor(key) : key;
}

function renderCourtCounts() {
  const names = [...new Set(allStalls.map(stall => stall.courtName))];
  for (const name of names) {
    if ([...courtList.querySelectorAll('.court-card')].some(button => courtValue(button) === name)) continue;
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'court-card';
    button.dataset.court = name;
    for (const [cls, text] of [['court-card__name', name], ['court-card__count', '']]) {
      const span = document.createElement('span');
      span.className = cls;
      span.textContent = text;
      button.append(span);
    }
    li.append(button);
    courtList.append(li);
  }
  courtList.querySelectorAll('.court-card').forEach(button => {
    const name = courtValue(button);
    const count = name ? allStalls.filter(stall => stall.courtName === name).length : allStalls.length;
    button.querySelector('.court-card__count').textContent = pluralise(count, 'stall', 'stalls');
  });
  // Show other cuisines actually present in the database too.
  for (const stall of allStalls) {
    if ([...cuisineList.querySelectorAll('.chip')].some(chip => chip.dataset.cuisine === stall.cuisine)) continue;
    const li = document.createElement('li');
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    chip.dataset.cuisine = stall.cuisine;
    chip.textContent = stall.cuisineLabel;
    li.append(chip);
    cuisineList.append(li);
  }
  syncPressed();
}

function buildStallCard(stall) {
  const fragment = cardTemplate.content.cloneNode(true);

  const image = fragment.querySelector('.stall-card__image');
  image.addEventListener(
    'error',
    () => {
      image.src = PLACEHOLDER_IMAGE;
    },
    { once: true },
  );
  image.src = stall.imagePath;

  fragment.querySelector('.tag').textContent = stall.cuisineLabel;
  fragment.querySelector('.stall-card__name').textContent = stall.name;
  fragment.querySelector('.stall-card__blurb').textContent = stall.blurb;

  let meta = stall.courtName;
  if (stall.itemCount !== null) {
    meta = `${stall.courtName}, ${pluralise(stall.itemCount, 'item', 'items')}`;
  }
  fragment.querySelector('.stall-card__meta').textContent = meta;

  const status = fragment.querySelector('.status');
  const link = fragment.querySelector('.stall-card__link');

  if (stall.isActive) {
    status.textContent = 'Accepting orders';
    status.classList.add('status--open');
    link.href = `stall-menu.html?id=${encodeURIComponent(String(stall.id))}`;
  } else {
    status.textContent = 'Closed';
    status.classList.add('status--closed');
    link.removeAttribute('href');
    link.textContent = 'Not taking orders';
    link.classList.add('stall-card__link--disabled');
    link.setAttribute('aria-disabled', 'true');
  }

  return fragment;
}

function renderStalls(stalls) {
  stallGrid.replaceChildren(...stalls.map(buildStallCard));
  stallCount.textContent = `${pluralise(stalls.length, 'stall', 'stalls')} found`;
  emptyMessage.hidden = stalls.length > 0;
}

function syncResultFilters() {
  const courts = new Map([['', 'All food courts']]);
  for (const button of courtList.querySelectorAll('.court-card')) {
    const value = courtValue(button);
    if (value) courts.set(value, value);
  }
  if (selectedCourt && !courts.has(selectedCourt)) courts.set(selectedCourt, selectedCourt);
  resultCourt.replaceChildren(...Array.from(courts, ([value, label]) => new Option(label, value)));
  resultCourt.value = selectedCourt || '';
  const activeCuisine = [...cuisineList.querySelectorAll('.chip')].find(chip => chip.dataset.cuisine === selectedCuisine);
  const active = [];
  if (selectedCourt) active.push(['court', selectedCourt]);
  if (selectedCuisine !== 'all') active.push(['cuisine', activeCuisine?.textContent.trim() || selectedCuisine]);
  if (searchText) active.push(['query', `“${searchText}”`]);
  filterSummary.replaceChildren();
  if (!active.length) {
    filterSummary.textContent = 'All stalls · No filters applied';
  }
  for (const [key, label] of active) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'result-active-chip';
    chip.dataset.removeFilter = key;
    chip.setAttribute('aria-label', `Remove ${key} filter: ${label}`);
    const text = document.createElement('span');
    text.textContent = label;
    const close = document.createElement('span');
    close.textContent = '×';
    close.setAttribute('aria-hidden', 'true');
    chip.append(text, close);
    filterSummary.append(chip);
  }
}

function syncPressed() {
  courtList.querySelectorAll('.court-card').forEach(button => setPressed(button, courtValue(button) === selectedCourt));
  cuisineList.querySelectorAll('.chip').forEach(chip => setPressed(chip, chip.dataset.cuisine === selectedCuisine));
  syncResultFilters();
}

function syncUrl() {
  const params = new URLSearchParams({ court: selectedCourt, cuisine: selectedCuisine });
  if (searchText) params.set('q', searchText);
  history.replaceState(null, '', `${location.pathname}?${params}`);
}

let requestId = 0;
let activeRequest;
let debounceTimer;
async function fetchStalls(params = {}, signal) {
  const response = await fetch(`/stalls/discover?${new URLSearchParams(params)}`, { signal, cache: 'no-store' });
  if (!response.ok) throw new Error(`Request failed with status ${response.status}`);
  return (await response.json()).map(normaliseStall);
}

async function refreshResults() {
  clearTimeout(debounceTimer);
  const id = ++requestId;
  activeRequest?.abort();
  activeRequest = new AbortController();
  syncPressed();
  syncUrl();
  loadingMessage.hidden = false;
  errorMessage.hidden = true;
  emptyMessage.hidden = true;
  stallGrid.replaceChildren();
  stallGrid.setAttribute('aria-busy', 'true');
  stallCount.textContent = 'Loading stalls…';
  try {
    const rows = await fetchStalls({ q: searchText, cuisine: selectedCuisine, court: selectedCourt }, activeRequest.signal);
    if (id !== requestId) return;
    renderStalls(rows);
  } catch (error) {
    if (id !== requestId || error.name === 'AbortError') return;
    console.error(error);
    errorMessage.hidden = false;
    stallCount.textContent = 'Unable to load stalls';
  } finally {
    if (id === requestId) {
      loadingMessage.hidden = true;
      stallGrid.setAttribute('aria-busy', 'false');
    }
  }
}

filterSummary.addEventListener('click', event => {
  const chip = event.target.closest('[data-remove-filter]');
  if (!chip) return;
  const key = chip.dataset.removeFilter;
  if (key === 'court') selectedCourt = '';
  if (key === 'cuisine') selectedCuisine = 'all';
  if (key === 'query') searchText = searchInput.value = '';
  refreshResults();
  if (key === 'court') resultCourt.focus();
  else if (key === 'cuisine') cuisineList.querySelector('[data-cuisine="all"]')?.focus();
  else searchInput.focus();
});
resultCourt.addEventListener('change', () => {
  selectedCourt = resultCourt.value;
  searchText = searchInput.value.trim();
  refreshResults();
});
courtList.addEventListener('click', event => {
  const button = event.target.closest('.court-card');
  if (!button) return;
  const court = courtValue(button);
  selectedCourt = selectedCourt === court ? '' : court;
  searchText = searchInput.value.trim();
  refreshResults();
});
cuisineList.addEventListener('click', event => {
  const chip = event.target.closest('.chip');
  if (!chip) return;
  selectedCuisine = chip.dataset.cuisine;
  searchText = searchInput.value.trim();
  refreshResults();
});
searchInput.addEventListener('input', () => {
  searchText = searchInput.value.trim();
  clearTimeout(debounceTimer);
  // Invalidate old results immediately, not only after the debounce.
  ++requestId;
  activeRequest?.abort();
  stallGrid.replaceChildren();
  stallGrid.setAttribute('aria-busy', 'true');
  loadingMessage.hidden = false;
  emptyMessage.hidden = true;
  errorMessage.hidden = true;
  stallCount.textContent = 'Loading stalls…';
  debounceTimer = setTimeout(refreshResults, 250);
});
searchForm.addEventListener('submit', event => {
  event.preventDefault();
  searchText = searchInput.value.trim();
  refreshResults();
});
document.getElementById('clear-filters').addEventListener('click', () => {
  selectedCourt = '';
  selectedCuisine = 'all';
  searchText = '';
  searchInput.value = '';
  refreshResults();
});

const params = new URLSearchParams(location.search);
const startingCourt = courtList.querySelector('.court-card[aria-pressed="true"]');
selectedCourt = (params.has('court') ? params.get('court') : params.has('q') || params.has('cuisine') ? '' : startingCourt ? courtValue(startingCourt) : '').slice(0, 100);
const initialCuisine = (params.get('cuisine') || 'all').toLowerCase();
selectedCuisine = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(initialCuisine) && initialCuisine.length <= 100 ? initialCuisine : 'all';
searchText = (params.get('q') || '').slice(0, 100).trim();
searchInput.value = searchText;
// Counts and filter options reflect the whole database, independent of the active filters.
fetchStalls().then(rows => { allStalls = rows; renderCourtCounts(); }).catch(console.error);
refreshResults();
