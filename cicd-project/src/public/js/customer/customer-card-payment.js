const TOKEN_KEY = 'token';
const LOGIN_PAGE = '/index.html';
const ORDERS_PAGE = 'orders.html';

const money = new Intl.NumberFormat('en-SG', { style: 'currency', currency: 'SGD' });

const params = new URLSearchParams(window.location.search);
const orderId = params.get('id') || params.get('orderId');

const loading = document.getElementById('loading');
const errorBox = document.getElementById('error');
const content = document.getElementById('content');
const title = document.getElementById('title');
const total = document.getElementById('total');
const payButton = document.getElementById('pay-button');
const paymentMessage = document.getElementById('payment-message');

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

function apiPost(path, body) {
  const headers = { 'Content-Type': 'application/json' };
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(path, { method: 'POST', headers, body: JSON.stringify(body) }).then((response) => {
    if (response.status === 401) {
      window.location.href = LOGIN_PAGE;
      throw new Error('Not signed in');
    }
    if (!response.ok) {
      return response.json().then((data) => { throw new Error(data.error || 'Request failed'); });
    }
    return response.json();
  });
}

function showError(message) {
  loading.hidden = true;
  errorBox.textContent = message;
  errorBox.hidden = false;
}

async function loadOrder() {
  if (!orderId) {
    showError('No order selected.');
    return;
  }
  try {
    const order = await apiGet(`/customer-orders/${orderId}`);
    title.textContent = order.orderNumber ? `Order ${order.orderNumber}` : `Order ${order.id}`;
    total.textContent = money.format(order.totalCents / 100);
    loading.hidden = true;
    content.hidden = false;
  } catch (error) {
    if (error.redirecting) return;
    showError('We could not load this order.');
  }
}

payButton.addEventListener('click', async () => {
  paymentMessage.hidden = true;
  payButton.disabled = true;
  payButton.textContent = 'Processing...';

  try {
    const result = await apiPost(`/payments/${orderId}/simulate`, {
      paymentMethod: 'CARD',
      paymentStatus: 'PAID',
    });

    window.location.href = `receipt.html?id=${encodeURIComponent(orderId)}`;
  } catch (error) {
    if (error.redirecting) return;
    paymentMessage.textContent = error.message || 'Payment failed. Please try again.';
    paymentMessage.hidden = false;
    payButton.disabled = false;
    payButton.textContent = 'Pay Now';
  }
});

document.getElementById('sign-out').addEventListener('click', () => {
  localStorage.removeItem(TOKEN_KEY);
  window.location.href = LOGIN_PAGE;
});

loadOrder();