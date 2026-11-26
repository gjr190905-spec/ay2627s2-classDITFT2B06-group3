async function loadAdminMetrics() {
  try {
    const response = await fetch('/admin/metrics');

    if (!response.ok) {
      throw new Error(`Request failed: ${response.status}`);
    }

    const metrics = await response.json();

    document.getElementById('total-accounts').textContent =
      metrics.totalAccounts;
    document.getElementById('total-stalls').textContent =
      metrics.totalStalls;
    document.getElementById('orders-today').textContent =
      metrics.ordersToday;
    document.getElementById('active-orders').textContent =
      metrics.activeOrders;
  } catch (error) {
    console.error('Could not load admin metrics:', error);
  }
}

const overview = document.getElementById('overview');
const accounts = document.getElementById('accounts');
const overviewLink = document.getElementById('overview-link');
const accountsLink = document.getElementById('accounts-link');
const accountsStatus = document.getElementById('accounts-status');
const accountsTable = accounts.querySelector('.account-table');
const accountsList = document.getElementById('accounts-list');
let accountsRequest;

async function loadAccounts() {
  accountsTable.hidden = true;
  accountsStatus.hidden = false;
  accountsStatus.textContent = 'Loading accounts…';

  try {
    const response = await fetch('/admin/accounts');
    if (!response.ok) {
      throw new Error(`Request failed: ${response.status}`);
    }

    const records = await response.json();
    accountsList.replaceChildren();
    for (const account of records) {
      const row = accountsList.insertRow();
      row.insertCell().textContent = account.name;
      row.insertCell().textContent = account.role;
      row.insertCell().textContent = account.isActive ? 'Active' : 'Inactive';
    }

    accountsTable.hidden = records.length === 0;
    accountsStatus.textContent = records.length === 0 ? 'No accounts found.' : '';
  } catch (error) {
    accountsStatus.textContent = 'Could not load accounts. Refresh the page to try again.';
    console.error('Could not load admin accounts:', error);
  }
}

function showAdminSection() {
  const showAccounts = window.location.hash === '#accounts';
  overview.hidden = showAccounts;
  accounts.hidden = !showAccounts;

  const currentLink = showAccounts ? accountsLink : overviewLink;
  const otherLink = showAccounts ? overviewLink : accountsLink;
  currentLink.setAttribute('aria-current', 'location');
  otherLink.removeAttribute('aria-current');

  if (showAccounts && !accountsRequest) {
    accountsRequest = loadAccounts().finally(() => {
      accountsRequest = undefined;
    });
  }
}

window.addEventListener('hashchange', showAdminSection);
showAdminSection();
loadAdminMetrics();
