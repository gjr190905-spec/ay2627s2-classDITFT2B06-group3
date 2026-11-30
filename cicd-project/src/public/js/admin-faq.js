const API_BASE = '/api/faqs';
const CATEGORIES = ['Ordering', 'Payment', 'Pickup'];

const createForm = document.getElementById('create-form');
const adminFaqList = document.getElementById('admin-faq-list');
const adminMessage = document.getElementById('admin-message');
const searchInput = document.getElementById('admin-faq-search');
const filterButtons = document.querySelectorAll('.faq-filter');

let allFaqs = [];
let activeCategory = '';

function showMessage(element, text, isError = false) {
  element.textContent = text;
  element.hidden = false;
  element.classList.toggle('message--error', isError);
}

function hideMessage(element) {
  element.hidden = true;
}

async function apiRequest(path, method = 'GET', body) {
  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return response.json();
}

async function checkAdminSession() {
  try {
    const response = await fetch('/api/auth/me', { credentials: 'same-origin' });
    if (!response.ok) throw new Error('Not signed in');
    await loadAdminFaqs();
  } catch {
    showMessage(adminMessage, 'Please sign in as an admin first.', true);
  }
}

async function loadAdminFaqs() {
  hideMessage(adminMessage);
  try {
    allFaqs = await apiRequest(`${API_BASE}/all`);
    renderFaqs();
  } catch (error) {
    showMessage(adminMessage, error.message, true);
  }
}

function makeButton(label, handler) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.addEventListener('click', handler);
  return button;
}

function renderFaqs() {
  adminFaqList.replaceChildren();
  const query = searchInput ? searchInput.value.trim().toLowerCase() : '';
  const filtered = allFaqs.filter((faq) => {
    const matchesCategory = activeCategory === '' || faq.category === activeCategory;
    const matchesSearch =
      query === '' ||
      faq.question.toLowerCase().includes(query) ||
      faq.answer.toLowerCase().includes(query);
    return matchesCategory && matchesSearch;
  });

  if (filtered.length === 0) {
    const empty = document.createElement('p');
    empty.textContent = 'No FAQs found.';
    adminFaqList.appendChild(empty);
    return;
  }

  filtered.forEach((faq) => adminFaqList.appendChild(buildCard(faq)));
}

function buildCard(faq) {
  const card = document.createElement('div');
  card.className = 'admin-card';

  const title = document.createElement('h3');
  title.textContent = faq.question;
  card.appendChild(title);

  const meta = document.createElement('p');
  meta.className = 'admin-faq-meta';
  const status = document.createElement('strong');
  status.className = faq.isPublished ? 'faq-status faq-status--published' : 'faq-status';
  status.textContent = faq.isPublished ? 'Published' : 'Unpublished';
  meta.append(`Category: ${faq.category} | `, status);
  card.appendChild(meta);

  const answer = document.createElement('p');
  answer.textContent = faq.answer;
  card.appendChild(answer);

  const actions = document.createElement('div');
  actions.className = 'admin-actions';
  actions.append(
    makeButton('Edit', () => startEdit(faq, card)),
    makeButton(faq.isPublished ? 'Unpublish' : 'Publish', () =>
      setPublished(faq, !faq.isPublished),
    ),
    makeButton('Delete', () => removeFaq(faq.id)),
  );
  card.appendChild(actions);
  return card;
}

// Editing only sends question, answer and category - never the publication flag.
function startEdit(faq, card) {
  card.replaceChildren();

  const heading = document.createElement('h3');
  heading.textContent = 'Edit FAQ';
  card.appendChild(heading);

  const form = document.createElement('form');
  form.className = 'admin-form';

  const questionLabel = document.createElement('label');
  questionLabel.textContent = 'Question';
  const question = document.createElement('input');
  question.type = 'text';
  question.value = faq.question;
  question.required = true;
  form.append(questionLabel, question);

  const answerLabel = document.createElement('label');
  answerLabel.textContent = 'Answer';
  const answer = document.createElement('textarea');
  answer.rows = 4;
  answer.value = faq.answer;
  answer.required = true;
  form.append(answerLabel, answer);

  const categoryLabel = document.createElement('label');
  categoryLabel.textContent = 'Category';
  const category = document.createElement('select');
  CATEGORIES.forEach((name) => {
    const option = document.createElement('option');
    option.value = name;
    option.textContent = name;
    option.selected = name === faq.category;
    category.appendChild(option);
  });
  form.append(categoryLabel, category);

  const actions = document.createElement('div');
  actions.className = 'admin-actions';
  const save = document.createElement('button');
  save.type = 'submit';
  save.textContent = 'Save';
  actions.append(save, makeButton('Cancel', renderFaqs));
  form.appendChild(actions);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    save.disabled = true;
    try {
      await apiRequest(`${API_BASE}/${faq.id}`, 'PUT', {
        question: question.value.trim(),
        answer: answer.value.trim(),
        category: category.value,
      });
      await loadAdminFaqs();
      showMessage(adminMessage, 'FAQ updated successfully.');
    } catch (error) {
      showMessage(adminMessage, error.message, true);
      save.disabled = false;
    }
  });

  card.appendChild(form);
  question.focus();
}

async function setPublished(faq, isPublished) {
  try {
    await apiRequest(`${API_BASE}/${faq.id}/published`, 'PATCH', { isPublished });
    await loadAdminFaqs();
    showMessage(adminMessage, isPublished ? 'FAQ published.' : 'FAQ unpublished.');
  } catch (error) {
    showMessage(adminMessage, error.message, true);
  }
}

async function createFaq(event) {
  event.preventDefault();
  const payload = {
    question: document.getElementById('create-question').value.trim(),
    answer: document.getElementById('create-answer').value.trim(),
    category: document.getElementById('create-category').value,
  };

  try {
    await apiRequest(API_BASE, 'POST', payload);
    createForm.reset();
    await loadAdminFaqs();
    showMessage(adminMessage, 'FAQ created. It is unpublished until you publish it.');
  } catch (error) {
    showMessage(adminMessage, error.message, true);
  }
}

async function removeFaq(id) {
  if (!confirm('Delete this FAQ? This cannot be undone.')) return;

  try {
    await apiRequest(`${API_BASE}/${id}`, 'DELETE');
    await loadAdminFaqs();
    showMessage(adminMessage, 'FAQ deleted successfully.');
  } catch (error) {
    showMessage(adminMessage, error.message, true);
  }
}

if (searchInput) searchInput.addEventListener('input', renderFaqs);
filterButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    filterButtons.forEach((b) => b.classList.remove('faq-filter--active'));
    btn.classList.add('faq-filter--active');
    activeCategory = btn.dataset.category;
    renderFaqs();
  });
});

createForm.addEventListener('submit', createFaq);
checkAdminSession();
