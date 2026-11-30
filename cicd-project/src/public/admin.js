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
const roleFilter = document.getElementById('account-role-filter');
const roleFilterFeedback = document.getElementById('account-filter-feedback');

function applyRoleFilter() {
  const selectedRole = roleFilter.value;
  let visibleCount = 0;
  for (const row of accountsList.rows) {
    row.hidden = Boolean(selectedRole && row.dataset.role !== selectedRole);
    if (!row.hidden) visibleCount++;
  }
  roleFilterFeedback.textContent = selectedRole && !visibleCount ? 'No accounts match this role.' : '';
}

roleFilter.addEventListener('change', applyRoleFilter);
let accountsRequest;
let savingAssignment = false;
const assignmentForm = document.getElementById('assign-stall-form');
const vendorPicker = document.getElementById('assignment-vendor');
const stallPicker = document.getElementById('assignment-stall');
const assignButton = assignmentForm.querySelector('button');
const assignmentFeedback = document.getElementById('assignment-feedback');

function addVendorOption(account) {
  const existing = Array.from(vendorPicker.options).find(option => option.value === String(account.id));
  if (account.role === 'vendor' && !existing) vendorPicker.add(new Option(account.name, account.id));
  if (account.role !== 'vendor') existing?.remove();
}

function syncAssignmentButton() {
  assignButton.disabled = savingAssignment || !vendorPicker.value || !stallPicker.value;
}

assignmentForm.addEventListener('change', syncAssignmentButton);
assignmentForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (assignButton.disabled) return;
  savingAssignment = true;
  assignButton.disabled = true;
  vendorPicker.disabled = true;
  stallPicker.disabled = true;
  assignmentFeedback.textContent = 'Assigning stall...';
  try {
    const accountId = vendorPicker.value;
    const accountName = vendorPicker.selectedOptions[0].text;
    const stallId = stallPicker.value;
    const response = await fetch(`/admin/accounts/${accountId}/stalls/${stallId}`, { method: 'PUT' });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not assign stall.');
    assignmentFeedback.textContent = `${result.stallName} was assigned to ${accountName}.`;
    await loadAccounts();
  } catch (error) {
    assignmentFeedback.textContent = error.message;
  } finally {
    savingAssignment = false;
    vendorPicker.disabled = false;
    stallPicker.disabled = false;
    syncAssignmentButton();
  }
});

function addAccountRow(account) {
  const row = accountsList.insertRow();
  row.dataset.role = account.role;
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
      row.dataset.role = account.role;
      addVendorOption(account);
      syncAssignmentButton();
      roleSelect.value = result.role;
      feedback.textContent = 'Role saved.';
      applyRoleFilter();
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
  roleFilterFeedback.textContent = '';
  accountsStatus.hidden = false;
  accountsStatus.textContent = 'Loading accounts…';

  try {
    const response = await fetch('/admin/accounts');
    if (!response.ok) {
      throw new Error(`Request failed: ${response.status}`);
    }

    const records = await response.json();
    accountsList.replaceChildren();
    vendorPicker.replaceChildren(new Option('Choose vendor', ''));
    stallPicker.replaceChildren(new Option('Choose stall', ''));
    records.forEach(addVendorOption);
    syncAssignmentButton();
    for (const account of records) {
      addAccountRow(account);
    }

    accountsTable.hidden = records.length === 0;
    applyRoleFilter();
    accountsStatus.textContent = records.length === 0 ? 'No accounts found.' : '';
    await loadUnownedStalls();
  } catch (error) {
    accountsStatus.textContent = 'Could not load accounts. Refresh the page to try again.';
    console.error('Could not load admin accounts:', error);
  }
}

async function loadUnownedStalls() {
  try {
    const response = await fetch('/admin/stalls/unowned');
    if (!response.ok) throw new Error('Could not load unowned stalls. Refresh the page to retry.');
    const stalls = await response.json();
    stalls.forEach(stall => stallPicker.add(new Option(stall.stallName, stall.id)));
    if (!stalls.length) stallPicker.options[0].text = 'No unowned stalls';
  } catch (error) {
    assignmentFeedback.textContent = error.message;
  }
}

const stalls = document.getElementById('stalls');
const stallsLink = document.getElementById('stalls-link');
const stallsStatus = document.getElementById('stalls-status');
const stallsTable = stalls.querySelector('.account-table');
const stallsList = document.getElementById('stalls-list');
let stallsRequest;

async function loadStalls() {
  stallsTable.hidden = true;
  stallsStatus.hidden = false;
  stallsStatus.textContent = 'Loading stalls...';
  try {
    const response = await fetch('/admin/stalls');
    if (!response.ok) throw new Error('Could not load stalls. Refresh the page to try again.');
    const records = await response.json();
    stallsList.replaceChildren();
    for (const stall of records) {
      const row = stallsList.insertRow();
      row.insertCell().textContent = stall.stallName;
      row.insertCell().textContent = stall.foodCourtName;
      const openStatus = stall.isOpen ? 'Open' : 'Closed';
      const badge = document.createElement('span');
      badge.className = 'stall-status';
      badge.dataset.status = stall.isActive ? openStatus : 'Inactive';
      badge.textContent = badge.dataset.status;
      row.insertCell().append(badge);
    }
    stallsTable.hidden = records.length === 0;
    stallsStatus.hidden = records.length > 0;
    stallsStatus.textContent = records.length ? '' : 'No stalls found.';
  } catch (error) {
    stallsStatus.textContent = 'Could not load stalls. Refresh the page to try again.';
    console.error('Could not load admin stalls:', error);
  }
}

function showAdminSection() {
  const showAccounts = window.location.hash === '#accounts';
  const showStalls = window.location.hash === '#stalls';
  overview.hidden = showAccounts || showStalls;
  accounts.hidden = !showAccounts;
  stalls.hidden = !showStalls;

  const currentLink = showStalls ? stallsLink : showAccounts ? accountsLink : overviewLink;
  for (const link of [overviewLink, accountsLink, stallsLink]) {
    link.removeAttribute('aria-current');
  }
  currentLink.setAttribute('aria-current', 'location');

  if (showStalls && !stallsRequest) {
    stallsRequest = loadStalls().finally(() => {
      stallsRequest = undefined;
    });
  }

  if (showAccounts && !accountsRequest && !savingAssignment) {
    accountsRequest = loadAccounts().finally(() => {
      accountsRequest = undefined;
    });
  }
}

window.addEventListener('hashchange', showAdminSection);
showAdminSection();
loadAdminMetrics();
