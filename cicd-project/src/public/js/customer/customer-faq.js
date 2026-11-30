const TOKEN_KEY = 'token';
const LOGIN_PAGE = '/index.html';

const loading = document.getElementById('faq-loading');
const errorBox = document.getElementById('faq-error');
const list = document.getElementById('faq-list');
const emptyState = document.getElementById('faq-empty');
const searchInput = document.getElementById('faq-search');
const filterButtons = document.querySelectorAll('.faq-filter');

let allFaqs = [];
let activeCategory = '';

function apiGet(path) {
  const headers = {};
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(path, { headers }).then((response) => {
    if (response.status === 401) {
      window.location.href = LOGIN_PAGE;
      throw new Error('Not signed in');
    }
    if (!response.ok) throw new Error(`Request failed with status ${response.status}`);
    return response.json();
  });
}

function showError(message) {
  loading.hidden = true;
  errorBox.textContent = message;
  errorBox.hidden = false;
}

function renderFaqs() {
  const query = searchInput.value.trim().toLowerCase();
  const filtered = allFaqs.filter((faq) => {
    const matchesCategory = activeCategory === '' || faq.category === activeCategory;
    const matchesSearch =
      query === '' ||
      faq.question.toLowerCase().includes(query) ||
      faq.answer.toLowerCase().includes(query);
    return matchesCategory && matchesSearch;
  });

  list.replaceChildren();
  if (filtered.length === 0) {
    emptyState.hidden = false;
    return;
  }
  emptyState.hidden = true;

  filtered.forEach((faq) => {
    const li = document.createElement('li');
    li.className = 'faq-item';

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'faq-question';
    button.textContent = faq.question;
    button.setAttribute('aria-expanded', 'false');

    const answer = document.createElement('div');
    answer.className = 'faq-answer';
    answer.hidden = true;
    const p = document.createElement('p');
    p.textContent = faq.answer;
    answer.appendChild(p);

    const category = document.createElement('span');
    category.className = 'faq-category';
    category.textContent = faq.category;

    button.addEventListener('click', () => {
      const expanded = button.getAttribute('aria-expanded') === 'true';
      button.setAttribute('aria-expanded', String(!expanded));
      answer.hidden = expanded;
    });

    li.appendChild(button);
    li.appendChild(answer);
    li.appendChild(category);
    list.appendChild(li);
  });
}

async function loadFaqs() {
  loading.hidden = false;
  errorBox.hidden = true;
  emptyState.hidden = true;
  list.replaceChildren();

  try {
    const faqs = await apiGet('/api/faqs');
    allFaqs = Array.isArray(faqs) ? faqs : [];
    loading.hidden = true;
    renderFaqs();
  } catch (error) {
    if (error.redirecting) return;
    loading.hidden = true;
    showError('We could not load the FAQs. Please try again.');
  }
}

filterButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    filterButtons.forEach((b) => b.classList.remove('faq-filter--active'));
    btn.classList.add('faq-filter--active');
    activeCategory = btn.dataset.category;
    renderFaqs();
  });
});

searchInput.addEventListener('input', renderFaqs);

document.getElementById('sign-out')?.addEventListener('click', () => {
  localStorage.removeItem(TOKEN_KEY);
  window.location.href = LOGIN_PAGE;
});

loadFaqs();
