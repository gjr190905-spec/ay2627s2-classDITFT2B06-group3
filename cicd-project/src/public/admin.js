async function writeAdmin(url, options) {
  const response = await fetch('/api/auth/me', { cache: 'no-store' });
  if (!response.ok) throw new Error('Could not verify your admin session.');
  const { user, csrfToken } = await response.json();
  if (user?.role !== 'admin' || !csrfToken) {
    throw new Error('Sign in with an active admin account to save changes.');
  }
  const headers = new Headers(options.headers);
  headers.set('X-CSRF-Token', csrfToken);
  return fetch(url, { ...options, headers });
}

const overviewRefresh = document.getElementById('overview-refresh');
const overviewStatus = document.getElementById('overview-status');
const overviewCounts = {
  totalAccounts: 'total-accounts',
  totalStalls: 'total-stalls',
  ordersToday: 'orders-today',
  activeOrders: 'active-orders',
};

async function loadAdminMetrics(showConfirmation = false) {
  overviewRefresh.disabled = true;
  overviewStatus.hidden = false;
  overviewStatus.textContent = 'Loading counts...';
  try {
    const response = await fetch('/admin/metrics', { cache: 'no-store' });
    if (!response.ok) throw new Error('Could not load counts. Use Refresh counts to try again.');
    const metrics = await response.json();
    for (const [field, id] of Object.entries(overviewCounts)) {
      document.getElementById(id).textContent = metrics[field].toLocaleString();
    }
    overviewStatus.textContent = showConfirmation ? 'Counts updated.' : '';
    overviewStatus.hidden = !showConfirmation;
  } catch (error) {
    overviewStatus.textContent = 'Could not load counts. Use Refresh counts to try again.';
    console.error('Could not load admin metrics:', error);
  } finally {
    overviewRefresh.disabled = false;
  }
}

overviewRefresh.addEventListener('click', () => loadAdminMetrics(true));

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
let savingAccounts = false;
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
  assignButton.disabled = savingAssignment || savingAccounts || !vendorPicker.value || !stallPicker.value;
}

assignmentForm.addEventListener('change', syncAssignmentButton);
assignmentForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (assignButton.disabled) return;
  savingAssignment = true;
  syncAccountSave();
  assignButton.disabled = true;
  vendorPicker.disabled = true;
  stallPicker.disabled = true;
  assignmentFeedback.textContent = 'Assigning stall...';
  try {
    const accountId = vendorPicker.value;
    const accountName = vendorPicker.selectedOptions[0].text;
    const stallId = stallPicker.value;
    const response = await writeAdmin(`/admin/accounts/${accountId}/stalls/${stallId}`, { method: 'PUT' });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not assign stall.');
    assignmentFeedback.textContent = `${result.stallName} was assigned to ${accountName}.`;
    await loadAccounts();
  } catch (error) {
    assignmentFeedback.textContent = error.message;
  } finally {
    savingAssignment = false;
    syncAccountSave();
    vendorPicker.disabled = false;
    stallPicker.disabled = false;
    syncAssignmentButton();
  }
});

const accountSaveButton = document.getElementById('save-account-changes');
const accountSaveFeedback = document.getElementById('account-save-feedback');
const accountChanges = new Map();

function syncAccountSave(message) {
  const count = accountChanges.size;
  accountSaveButton.disabled = !count || savingAccounts || savingAssignment;
  accountSaveButton.textContent = savingAccounts ? 'Saving...' : 'Save changes';
  accountSaveFeedback.textContent = message ?? (count
    ? `${count} ${count === 1 ? "account has" : "accounts have"} unsaved changes.`
    : '');
}

function addAccountRow(account) {
  const row = accountsList.insertRow();
  row.dataset.role = account.role;
  row.insertCell().textContent = account.name;
  const roleSelect = document.createElement('select');
  roleSelect.setAttribute('aria-label', 'Role for ' + account.name);
  for (const role of ['customer', 'staff', 'vendor', 'admin']) {
    roleSelect.add(new Option(role, role));
  }
  const pending = accountChanges.get(account.id);
  roleSelect.value = pending?.role ?? account.role;
  row.insertCell().append(roleSelect);
  row.insertCell().textContent = account.assignedStalls.join(', ') || 'None';
  const badge = document.createElement('span');
  badge.className = 'status-badge';
  row.insertCell().append(badge);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'account-status-action';
  row.insertCell().append(button);
  let isActive = pending?.isActive ?? account.isActive;

  function showStatus() {
    badge.dataset.status = isActive ? 'Active' : 'Inactive';
    badge.textContent = badge.dataset.status;
    button.textContent = isActive ? 'Deactivate' : 'Activate';
    button.setAttribute('aria-label', `${button.textContent} ${account.name}`);
  }

  function trackChanges() {
    const change = { id: account.id };
    if (roleSelect.value !== account.role) change.role = roleSelect.value;
    if (isActive !== account.isActive) change.isActive = isActive;
    const hasChanges = 'role' in change || 'isActive' in change;
    if (hasChanges) accountChanges.set(account.id, change);
    else accountChanges.delete(account.id);
    row.toggleAttribute('data-pending', hasChanges);
    syncAccountSave();
  }

  roleSelect.addEventListener('change', trackChanges);
  button.addEventListener('click', () => {
    isActive = !isActive;
    showStatus();
    trackChanges();
  });
  showStatus();
  row.toggleAttribute('data-pending', Boolean(pending));
  roleSelect.disabled = savingAccounts;
  button.disabled = savingAccounts;
}

accountSaveButton.addEventListener('click', async () => {
  if (!accountChanges.size || savingAccounts || savingAssignment) return;
  savingAccounts = true;
  syncAccountSave('Saving account changes...');
  syncAssignmentButton();
  for (const control of accountsList.querySelectorAll('button, select')) control.disabled = true;
  let message;
  try {
    const response = await writeAdmin('/admin/accounts', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ changes: [...accountChanges.values()] }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not save account changes.');
    accountChanges.clear();
    message = `${result.updated} ${result.updated === 1 ? "account" : "accounts"} updated.`;
    await loadAccounts();
  } catch (error) {
    message = error.message;
  } finally {
    savingAccounts = false;
    for (const control of accountsList.querySelectorAll('button, select')) control.disabled = false;
    syncAccountSave(message);
    syncAssignmentButton();
  }
});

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
const stallEditor = document.getElementById('stall-editor');
const stallEditorTitle = document.getElementById('stall-editor-title');
const addStallButton = document.getElementById('add-stall');
const stallEditForm = document.getElementById('stall-edit-form');
const stallEditFeedback = document.getElementById('stall-edit-feedback');
const stallEditSave = stallEditForm.querySelector('[type=submit]');
const stallEditCancel = document.getElementById('stall-edit-cancel');
const stallOperatingHelp = document.getElementById('stall-operating-help');
let editingStall;
let savingStall = false;

async function openStallEditor(stall = {}) {
  if (savingStall) return;
  editingStall = stall;
  const creating = !stall.id;
  stallEditorTitle.textContent = creating ? 'Add stall' : 'Edit stall details';
  stallEditSave.textContent = creating ? 'Add stall' : 'Save changes';
  const fields = stallEditForm.elements;
  fields.stallName.value = stall.stallName ?? '';
  fields.pickupLocation.value = stall.pickupLocation ?? 'Stall counter';
  fields.description.value = stall.description ?? '';
  fields.capacityPerSlot.value = stall.capacityPerSlot ?? 5;
  fields.isOpen.value = String(Boolean(stall.isActive && stall.isOpen));
  fields.isOpen.disabled = !stall.isActive;
  stallOperatingHelp.textContent = creating ? 'New stalls start closed.' : stall.isActive ? '' : 'This stall is inactive.';
  fields.foodCourtId.replaceChildren(new Option('Loading food courts...', ''));
  stallEditSave.disabled = true;
  stallEditFeedback.textContent = '';
  stallEditor.showModal();
  try {
    const response = await fetch('/admin/food-courts');
    if (!response.ok) throw new Error('Could not load food courts. Reopen the editor to retry.');
    const courts = await response.json();
    if (!stallEditor.open || editingStall !== stall) return;
    fields.foodCourtId.replaceChildren(new Option('Choose food court', ''));
    for (const court of courts) fields.foodCourtId.add(new Option(court.name, court.id));
    fields.foodCourtId.value = stall.foodCourtId ? String(stall.foodCourtId) : '';
    stallEditSave.disabled = false;
  } catch (error) {
    if (stallEditor.open && editingStall === stall) stallEditFeedback.textContent = error.message;
  }
}

addStallButton.addEventListener('click', () => openStallEditor());
stallEditCancel.addEventListener('click', () => stallEditor.close());
stallEditor.addEventListener('cancel', event => {
  if (savingStall) event.preventDefault();
});
stallEditForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (stallEditSave.disabled) return;
  const creating = !editingStall.id;
  const payload = Object.fromEntries(new FormData(stallEditForm));
  payload.foodCourtId = Number(payload.foodCourtId);
  if (payload.isOpen !== undefined) {
    const isOpen = payload.isOpen === 'true';
    if (isOpen !== editingStall.isOpen) payload.isOpen = isOpen;
    else delete payload.isOpen;
  }
  payload.capacityPerSlot = Number(payload.capacityPerSlot);
  savingStall = true;
  stallEditSave.disabled = true;
  stallEditCancel.disabled = true;
  stallEditFeedback.textContent = 'Saving changes...';
  try {
    const url = creating ? '/admin/stalls' : `/admin/stalls/${editingStall.id}`;
    const response = await writeAdmin(url, {
      method: creating ? 'POST' : 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not save stall.');
    stallEditor.close();
    await loadStalls();
    if (stallsStatus.hidden) {
      stallsStatus.textContent = creating ? 'Stall added.' : 'Stall changes saved.';
      stallsStatus.hidden = false;
    }
  } catch (error) {
    stallEditFeedback.textContent = error.message;
  } finally {
    savingStall = false;
    stallEditSave.disabled = false;
    stallEditCancel.disabled = false;
  }
});

function addStallActions(row, stall, badge) {
  const actionGroup = document.createElement('div');
  actionGroup.className = 'stall-row-actions';
  const editButton = document.createElement('button');
  editButton.type = 'button';
  editButton.textContent = 'Edit';
  editButton.setAttribute('aria-label', `Edit ${stall.stallName}`);
  editButton.addEventListener('click', () => openStallEditor(stall));
  const statusButton = document.createElement('button');
  statusButton.type = 'button';
  statusButton.className = 'stall-status-action';
  const deleteButton = document.createElement('button');
  deleteButton.type = 'button';
  deleteButton.textContent = 'Delete';
  deleteButton.setAttribute('aria-label', `Delete ${stall.stallName}`);
  actionGroup.append(editButton, statusButton, deleteButton);
  row.insertCell().append(actionGroup);

  function renderStatus() {
    badge.dataset.status = stall.isActive ? (stall.isOpen ? 'Open' : 'Closed') : 'Inactive';
    badge.textContent = badge.dataset.status;
    statusButton.textContent = stall.isActive ? 'Deactivate' : 'Reactivate';
    deleteButton.hidden = stall.isActive;
    statusButton.setAttribute('aria-label', `${statusButton.textContent} ${stall.stallName}`);
  }

  statusButton.addEventListener('click', async () => {
    if (savingStall) return;
    const isActive = !stall.isActive;
    const confirmation = isActive
      ? `Reactivate ${stall.stallName} as a closed stall?`
      : `Deactivate ${stall.stallName}? It will close and be hidden from customer browsing.`;
    if (!window.confirm(confirmation)) return;
    savingStall = true;
    statusButton.disabled = true;
    editButton.disabled = true;
    stallsStatus.hidden = false;
    stallsStatus.textContent = 'Updating stall status...';
    try {
      const response = await writeAdmin(`/admin/stalls/${stall.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not update stall status.');
      stall.isActive = result.isActive;
      stall.isOpen = result.isOpen;
      renderStatus();
      stallsStatus.textContent = `${stall.stallName} ${result.isActive ? "reactivated as Closed" : "deactivated"}.`;
    } catch (error) {
      stallsStatus.textContent = error.message;
    } finally {
      savingStall = false;
      statusButton.disabled = false;
      editButton.disabled = false;
    }
  });
  deleteButton.addEventListener('click', async () => {
    if (savingStall) return;
    if (!window.confirm(`Permanently delete ${stall.stallName}? This cannot be undone.`)) return;
    savingStall = true;
    deleteButton.disabled = true;
    statusButton.disabled = true;
    editButton.disabled = true;
    stallsStatus.hidden = false;
    stallsStatus.textContent = 'Deleting stall...';
    try {
      const response = await writeAdmin(`/admin/stalls/${stall.id}`, { method: 'DELETE' });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || 'Could not delete stall.');
      }
      row.remove();
      stallsTable.hidden = stallsList.rows.length === 0;
      stallsStatus.textContent = `${stall.stallName} deleted.`;
      addStallButton.focus();
    } catch (error) {
      stallsStatus.textContent = error.message;
    } finally {
      savingStall = false;
      deleteButton.disabled = false;
      statusButton.disabled = false;
      editButton.disabled = false;
    }
  });
  renderStatus();
}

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
      row.insertCell().textContent = stall.capacityPerSlot === null
        ? '5 / slot (default)'
        : `${stall.capacityPerSlot} / slot`;
      const badge = document.createElement('span');
      badge.className = 'status-badge';
      row.insertCell().append(badge);
      addStallActions(row, stall, badge);
    }
    stallsTable.hidden = records.length === 0;
    stallsStatus.hidden = records.length > 0;
    stallsStatus.textContent = records.length ? '' : 'No stalls found.';
  } catch (error) {
    stallsStatus.textContent = 'Could not load stalls. Refresh the page to try again.';
    console.error('Could not load admin stalls:', error);
  }
}

const stallAlertsList = document.getElementById('stall-alerts-list');
const stallAlertsStatus = document.getElementById('stall-alerts-status');
const refreshStallAlerts = document.getElementById('refresh-stall-alerts');
const stallAlertActions = {
  unassigned: ['No vendor assigned', 'Accounts & Roles', '#accounts'],
  no_available_items: ['Open with no available menu items', 'Stall Management', '#stalls'],
};

async function loadStallAlerts() {
  if (refreshStallAlerts.disabled) return;
  refreshStallAlerts.disabled = true;
  stallAlertsList.hidden = true;
  stallAlertsStatus.textContent = 'Checking stalls...';
  try {
    const response = await fetch('/admin/alerts');
    if (!response.ok) throw new Error('Could not load stall alerts.');
    const alerts = await response.json();
    stallAlertsList.replaceChildren();
    for (const alert of alerts) {
      const [reason, label, href] = stallAlertActions[alert.code];
      const item = document.createElement('li');
      item.className = 'attention-item';
      const details = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = alert.stallName;
      const summary = document.createElement('p');
      summary.className = 'attention-reason';
      summary.textContent = alert.foodCourtName + ' - ' + reason;
      details.append(title, summary);
      const link = document.createElement('a');
      link.href = href;
      link.textContent = label;
      item.append(details, link);
      stallAlertsList.append(item);
    }
    stallAlertsList.hidden = alerts.length === 0;
    stallAlertsStatus.textContent = alerts.length
      ? `${alerts.length} ${alerts.length === 1 ? "issue needs" : "issues need"} attention.`
      : 'No stalls need attention.';
  } catch (error) {
    stallAlertsStatus.textContent = 'Could not load stall alerts. Use Refresh alerts to try again.';
    console.error('Could not load stall alerts:', error);
  } finally {
    refreshStallAlerts.disabled = false;
  }
}

refreshStallAlerts.addEventListener('click', loadStallAlerts);

function showAdminSection() {
  const showAccounts = window.location.hash === '#accounts';
  const showStalls = window.location.hash === '#stalls';
  const showReviews = window.location.hash === '#reviews';
  const showFaq = window.location.hash === '#faq';
  const reviewsLink = document.getElementById('reviews-link');
  const faqLink = document.getElementById('faq-link');
  document.getElementById('reviews').hidden = !showReviews;
  document.getElementById('faq').hidden = !showFaq;
  overview.hidden = showAccounts || showStalls || showReviews || showFaq;
  accounts.hidden = !showAccounts;
  stalls.hidden = !showStalls;
  if (!overview.hidden) loadStallAlerts();
  if (window.location.hash === '#orders' && !overviewDetail.open) {
    void showOverviewDetail(overview.querySelector('[data-metric=active]'));
  }

  const currentLink = showReviews ? reviewsLink : showFaq ? faqLink : showStalls ? stallsLink : showAccounts ? accountsLink : overviewLink;
  for (const link of [overviewLink, accountsLink, stallsLink, faqLink, reviewsLink]) {
    link.removeAttribute('aria-current');
  }
  currentLink.setAttribute('aria-current', 'location');
  if (showReviews) void window.MakanReviewSuite.mountRole(document.getElementById('ml-admin-review-panel'), 'admin');

  if (showStalls && !stallsRequest && !savingStall) {
    stallsRequest = loadStalls().finally(() => {
      stallsRequest = undefined;
    });
  }

  if (showAccounts && !accountsRequest && !savingAssignment && !savingAccounts) {
    accountsRequest = loadAccounts().finally(() => {
      accountsRequest = undefined;
    });
  }
}

const overviewDetail = document.getElementById('overview-detail');
const overviewDetailTitle = document.getElementById('overview-detail-title');
const overviewDetailStatus = document.getElementById('overview-detail-status');
const overviewDetailTable = document.getElementById('overview-detail-table');
const overviewDetailHead = overviewDetailTable.querySelector('thead tr');
const overviewDetailBody = overviewDetailTable.querySelector('tbody');
const overviewOrderDate = new Intl.DateTimeFormat('en-SG', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Singapore',
});
const overviewOrderColumns = [
  ['Order', row => row.orderNumber],
  ['Stall', row => row.stallName],
  ['Status', row => row.status],
  ['Placed (SGT)', row => overviewOrderDate.format(new Date(row.createdAt))],
];
const overviewDetailColumns = {
  accounts: [
    ['Account', row => row.name],
    ['Role', row => row.role],
    ['Status', row => row.isActive ? 'Active' : 'Inactive'],
  ],
  stalls: [
    ['Stall', row => row.stallName],
    ['Food court', row => row.foodCourtName],
    ['Status', row => row.isActive ? (row.isOpen ? 'Open' : 'Closed') : 'Inactive'],
  ],
  today: overviewOrderColumns,
  active: overviewOrderColumns,
};
let overviewDetailRequest;

async function showOverviewDetail(button) {
  const metric = button.dataset.metric;
  const columns = overviewDetailColumns[metric];
  const request = new AbortController();
  overviewDetailRequest?.abort();
  overviewDetailRequest = request;
  overviewDetailTitle.textContent = button.querySelector('.metric-label').textContent;
  overviewDetailStatus.textContent = 'Loading records...';
  overviewDetailTable.hidden = true;
  overviewDetail.showModal();
  try {
    const response = await fetch(`/admin/metrics/${metric}`, { signal: request.signal });
    const records = await response.json();
    if (!response.ok) throw new Error(records.error || 'Could not load records.');
    if (request.signal.aborted) return;
    overviewDetailHead.replaceChildren();
    for (const [label] of columns) {
      const heading = document.createElement('th');
      heading.scope = 'col';
      heading.textContent = label;
      overviewDetailHead.append(heading);
    }
    overviewDetailBody.replaceChildren();
    for (const record of records) {
      const row = overviewDetailBody.insertRow();
      for (const [, value] of columns) row.insertCell().textContent = value(record);
    }
    const metricCount = document.getElementById(button.getAttribute('aria-describedby'));
    metricCount.textContent = records.length.toLocaleString();
    overviewDetailTable.hidden = records.length === 0;
    overviewDetailStatus.textContent = records.length
      ? `${records.length} ${records.length === 1 ? "record" : "records"}`
      : 'No matching records.';
  } catch (error) {
    if (!request.signal.aborted) {
      overviewDetailStatus.textContent = 'Could not load records. Close and reopen this card to try again.';
      console.error('Could not load overview records:', error);
    }
  }
}

overviewDetail.addEventListener('close', () => {
  if (!overviewDetail.open) overviewDetailRequest?.abort();
});
for (const button of overview.querySelectorAll('[data-metric]')) {
  button.addEventListener('click', () => showOverviewDetail(button));
}

const adminProfile = document.getElementById('admin-profile');
const adminSignIn = document.getElementById('admin-sign-in');
const adminSignOut = document.getElementById('admin-sign-out');
const adminSessionFeedback = document.getElementById('admin-session-feedback');

async function loadAdminHeader() {
  try {
    const response = await fetch('/api/auth/me', { cache: 'no-store' });
    if (!response.ok) throw new Error('Could not load the session.');
    const { user } = await response.json();
    if (user?.role !== 'admin') {
      adminSignIn.hidden = false;
      window.location.replace('/index.html#login');
      return false;
    }
    const firstName = user.displayName?.trim().split(/\s+/)[0] || 'Admin';
    const avatar = document.getElementById('admin-profile-initial');
    avatar.textContent = firstName.charAt(0).toUpperCase();
    if (typeof user.avatarUrl === 'string' && user.avatarUrl.startsWith('/api/profile/avatar?v=')) {
      const img = document.createElement('img');
      img.src = user.avatarUrl;
      img.alt = '';
      img.addEventListener('error', () => { avatar.textContent = firstName.charAt(0).toUpperCase(); }, { once: true });
      avatar.replaceChildren(img);
    }
    document.getElementById('admin-profile-name').textContent = firstName;
    adminProfile.hidden = false;
    adminSignOut.hidden = false;
    document.getElementById('admin-notifications').hidden = false;
    return true;
  } catch (error) {
    adminSessionFeedback.textContent = error.message;
    adminSignIn.hidden = false;
    return false;
  }
}

adminSignOut.addEventListener('click', async () => {
  adminSignOut.disabled = true;
  adminSessionFeedback.textContent = '';
  try {
    const response = await writeAdmin('/api/auth/logout', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
    });
    if (!response.ok && response.status !== 401) throw new Error('Could not sign out. Try again.');
    try { localStorage.removeItem('token'); localStorage.setItem('ml_signed_out', '1'); sessionStorage.removeItem('vendorId'); } catch { /* Session was revoked on the server. */ }
    window.location.assign('/index.html#login');
  } catch (error) {
    adminSessionFeedback.textContent = error.message;
    adminSignOut.disabled = false;
  }
});

document.getElementById('site-orders').addEventListener('click', () => {
  showOverviewDetail(overview.querySelector('[data-metric=active]'));
});

const siteInfo = document.getElementById('admin-site-info');
for (const button of document.querySelectorAll('[data-site-info]')) {
  button.addEventListener('click', () => {
    const template = document.getElementById(`site-info-${button.dataset.siteInfo}`);
    document.getElementById('admin-site-info-title').textContent = template.content.querySelector('span').textContent;
    document.getElementById('admin-site-info-copy').textContent = template.content.querySelector('p').textContent;
    siteInfo.showModal();
  });
}

function adminNoteVisual(eventType) {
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
const adminBell = document.getElementById('admin-notifications');
const adminInbox = document.getElementById('ml-inbox');
const adminMenu = document.getElementById('ml-main-links');
const adminToggle = document.getElementById('ml-toggle');
let adminNotesBusy = false;
let adminNotesSnapshot = null;
function showAdminInbox(open) {
  adminInbox.hidden = !open;
  adminBell.setAttribute('aria-expanded', String(open));
  if (open) void refreshAdminUnread();
}
function showAdminMenu(open) {
  adminMenu.classList.toggle('ml-open', open);
  adminToggle.setAttribute('aria-expanded', String(open));
}
adminBell.addEventListener('click', () => { showAdminMenu(false); showAdminInbox(adminInbox.hidden); });
adminToggle.addEventListener('click', () => { showAdminInbox(false); showAdminMenu(!adminMenu.classList.contains('ml-open')); });
adminMenu.addEventListener('click', () => showAdminMenu(false));
document.addEventListener('click', event => {
  if (!adminInbox.hidden && !adminInbox.contains(event.target) && !adminBell.contains(event.target)) showAdminInbox(false);
  if (!adminMenu.contains(event.target) && !adminToggle.contains(event.target)) showAdminMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  if (!adminInbox.hidden) { showAdminInbox(false); adminBell.focus(); }
  if (adminMenu.classList.contains('ml-open')) { showAdminMenu(false); adminToggle.focus(); }
});
function appendAdminInboxLink() {
  const all = document.createElement('a');
  all.className = 'ml-inbox-all';
  all.href = '/index.html#notifications';
  all.textContent = 'View all notifications →';
  adminInbox.append(all);
}
async function refreshAdminUnread() {
  if (adminNotesBusy) return;
  adminNotesBusy = true;
  const badge = document.getElementById('ml-admin-unread');
  try {
    const data = await window.MakanReviewSuite.sessionRequest('/api/activity-notifications');
    const count = Math.max(0, Number(data.unreadCount) || 0);
    badge.hidden = !count;
    badge.textContent = count > 99 ? '99+' : String(count || '');
    adminBell.setAttribute('aria-label', count ? `Notifications, ${count} unread` : 'Notifications');
    const notes = Array.isArray(data.notifications) ? data.notifications.slice(0, 5) : [];
    const snapshot = JSON.stringify([count, notes]);
    if (adminNotesSnapshot === snapshot) return;
    adminNotesSnapshot = snapshot;
    const heading = document.createElement('div');
    heading.className = 'ml-inbox-heading';
    const title = document.createElement('strong'); title.textContent = 'Notifications';
    const unread = document.createElement('span'); unread.textContent = `${count} unread`;
    heading.append(title, unread); adminInbox.replaceChildren(heading);
    if (!notes.length) { const empty = document.createElement('p'); empty.textContent = 'No notifications yet.'; adminInbox.append(empty); }
    for (const note of notes) {
      const article = document.createElement('article');
      article.className = 'ml-premium-note' + (note.readAt ? '' : ' ml-unread');
      const [tone, path] = adminNoteVisual(note.eventType);
      const icon = document.createElement('span'); icon.className = 'ml-note-icon tone-' + tone;
      icon.setAttribute('aria-hidden', 'true');
      icon.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
      const content = document.createElement('div'); content.className = 'ml-note-content';
      const title = document.createElement('strong'); title.textContent = note.title || 'Notification';
      const message = document.createElement('p'); message.textContent = note.message || '';
      content.append(title, message);
      const date = new Date(note.createdAt);
      if (note.createdAt && Number.isFinite(date.getTime())) {
        const time = document.createElement('time'); time.dateTime = date.toISOString();
        time.textContent = new Intl.DateTimeFormat('en-SG', {timeZone:'Asia/Singapore',dateStyle:'medium',timeStyle:'short'}).format(date);
        content.append(time);
      }
      const id = Number(note.id);
      if (Number.isSafeInteger(id) && id > 0) for (const action of note.readAt ? ['dismiss'] : ['read','dismiss']) {
        const button = document.createElement('button'); button.type = 'button';
        button.textContent = action === 'read' ? 'Mark as read' : 'Dismiss';
        button.addEventListener('click', async () => {
          button.disabled = true;
          try {
            await window.MakanReviewSuite.sessionRequest(`/api/activity-notifications/${id}/${action}`, {method:'POST',body:{}});
            adminNotesSnapshot = null;
            await refreshAdminUnread();
          } catch { button.textContent = 'Try again'; }
          finally { button.disabled = false; }
        });
        content.append(button);
      }
      if (String(note.eventType || '').startsWith('REVIEW_')) {
        const link = document.createElement('a'); link.className = 'ml-note-open'; link.href = '#reviews'; link.textContent = 'Review moderation';
        link.addEventListener('click', () => showAdminInbox(false)); content.append(link);
      }
      article.append(icon, content); adminInbox.append(article);
    }
    appendAdminInboxLink();
  } catch {
    adminNotesSnapshot = null; badge.hidden = true;
    adminInbox.textContent = 'Notifications unavailable. Try again shortly.'; appendAdminInboxLink();
  } finally { adminNotesBusy = false; }
}

async function startAdminPortal() {
  if (!await loadAdminHeader()) return;
  // Restore the guide link if it was removed from the shared admin navigation.
  const nav = document.getElementById('ml-main-links');
  if (nav && !nav.querySelector('a[href="/index.html#how"]')) {
    const guide = document.createElement('a');
    guide.href = '/index.html#how';
    guide.textContent = 'How It Works';
    nav.insertBefore(guide, nav.querySelector('#site-orders') || null);
  }
  window.addEventListener('hashchange', showAdminSection);
  showAdminSection();
  loadAdminMetrics();
  void refreshAdminUnread();
  window.setInterval(() => { if (!document.hidden) void refreshAdminUnread(); }, 10000);
}
void startAdminPortal();
