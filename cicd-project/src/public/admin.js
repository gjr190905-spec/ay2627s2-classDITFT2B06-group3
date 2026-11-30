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

function addAccountRow(account) {
  const row = accountsList.insertRow();
  row.insertCell().textContent = account.name;
  const roleCell = row.insertCell();
  const roleSelect = document.createElement('select');
  roleSelect.setAttribute('aria-label', 'Role for ' + account.name);
  for (const role of ['customer', 'staff', 'vendor', 'admin']) {
    roleSelect.add(new Option(role, role));
  }
  roleSelect.value = account.role;
  const saveRole = document.createElement('button');
  saveRole.type = 'button';
  saveRole.textContent = 'Save role';
  saveRole.disabled = true;
  saveRole.setAttribute('aria-label', 'Save role for ' + account.name);
  roleCell.append(roleSelect, saveRole);
  row.insertCell().textContent = account.assignedStalls.join(', ') || 'None';
  const status = row.insertCell();
  const action = row.insertCell();
  const button = document.createElement('button');
  const feedback = document.createElement('span');
  button.type = 'button';
  feedback.className = 'account-feedback';
  feedback.setAttribute('role', 'status');
  action.append(button, feedback);

  function showStatus(isActive) {
    account.isActive = isActive;
    status.textContent = isActive ? 'Active' : 'Inactive';
    button.textContent = isActive ? 'Deactivate' : 'Activate';
    button.setAttribute('aria-label', `${button.textContent} ${account.name}`);
  }

  function syncRoleButton() {
    saveRole.disabled = roleSelect.value === account.role;
  }

  roleSelect.addEventListener('change', syncRoleButton);
  saveRole.addEventListener('click', async () => {
    saveRole.disabled = true;
    roleSelect.disabled = true;
    button.disabled = true;
    feedback.textContent = 'Saving role...';
    try {
      const response = await fetch('/admin/accounts/' + account.id + '/role', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: roleSelect.value }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || 'Request failed: ' + response.status);
      }
      account.role = result.role;
      roleSelect.value = result.role;
      feedback.textContent = 'Role saved.';
    } catch (error) {
      feedback.textContent = 'Could not save role. ' + error.message;
    } finally {
      roleSelect.disabled = false;
      button.disabled = false;
      syncRoleButton();
    }
  });

  showStatus(account.isActive);
  button.addEventListener('click', async () => {
    button.disabled = true;
    saveRole.disabled = true;
    roleSelect.disabled = true;
    feedback.textContent = 'Saving…';
    try {
      const response = await fetch(`/admin/accounts/${account.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !account.isActive }),
      });
      if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
      }

      const updated = await response.json();
      showStatus(updated.isActive);
      feedback.textContent = 'Saved.';
    } catch (error) {
      feedback.textContent = 'Could not save status. Refresh the page to check it.';
      console.error('Could not update account status:', error);
    } finally {
      roleSelect.disabled = false;
      syncRoleButton();
      button.disabled = false;
    }
  });
}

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
      addAccountRow(account);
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
