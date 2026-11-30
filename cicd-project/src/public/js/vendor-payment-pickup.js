/* ─────────────────────────────────────────────────────────
   Vendor payment & pickup handover page
   - Lists today's Ready orders (earliest pickup window first) and what has
     already been handed over
   - Shows whether each order was paid online or still needs payment at the counter
   - At the counter: scan the student's pickup QR (camera, USB scanner or pasted code),
     find an order by number, or pick it from the list; then check the number, take
     payment, hand over the food, mark Collected
   Uses the same order API as the dashboard (/vendors/:vendorId/orders/...).
   Pickup QR (vendor_qr): POST /vendors/:vendorId/orders/pickup-qr checks a scanned code.
   ───────────────────────────────────────────────────────── */

const API_URL = ''; // Same origin as the Express server
const SESSION_KEY = 'vendorId';
const TIME_ZONE = 'Asia/Singapore';
const REFRESH_MS = 20000;

const STATUS_LABEL = {
  CONFIRMED: 'Confirmed',
  PREPARING: 'Preparing',
  READY: 'Ready',
  COLLECTED: 'Collected',
  CANCELLED: 'Cancelled',
};

const METHOD_LABEL = { CARD: 'card', PAYNOW: 'PayNow', CASH: 'cash' };

// Same format the server issues (PickupQr.model): "MLP-" + 64 hex characters
const PICKUP_CODE = /^MLP-[a-f0-9]{64}$/;
// Fallback QR reader for browsers without BarcodeDetector (loaded on first camera use)
const JSQR_SRC = '../js/lib/jsQR.js';

const state = {
  vendorId: null,
  orders: [], // today's orders, flattened from the pickup windows
  selected: null, // the order open at the counter
  viaQr: false, // the open order was found with its pickup QR
  busy: false,
  camera: null, // { stream, detector, frame } while the camera is scanning
  refreshTimer: null,
};

const el = {};

/* ── Session ────────────────────────────────────────────── */

async function resolveVendorId() {
  const response=await fetch('/api/auth/me',{credentials:'same-origin',cache:'no-store'});
  if(!response.ok) return null;
  const {user}=await response.json();
  if(user?.role!=='vendor'||!Number.isSafeInteger(user.stallId)||user.stallId<=0) return null;
  sessionStorage.setItem(SESSION_KEY,String(user.stallId));
  return user.stallId;
}

/* ── API ────────────────────────────────────────────────── */

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    ...options,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return body;
}

const api = {
  vendor: (vid) => request(`/vendors/${vid}`),
  orders: (vid) => request(`/vendors/${vid}/orders`),
  byNumber: (vid, n) => request(`/vendors/${vid}/orders/number/${encodeURIComponent(n)}`),
  reviewQr: (vid, code) =>
    request(`/vendors/${vid}/orders/pickup-qr`, { method: 'POST', body: JSON.stringify({ code }) }),
  collect: (vid, id, body) =>
    request(`/vendors/${vid}/orders/${id}/collect`, { method: 'POST', body: JSON.stringify(body) }),
};

/* ── Formatting ─────────────────────────────────────────── */

const timeFormat = new Intl.DateTimeFormat('en-SG', {
  hour: 'numeric',
  minute: '2-digit',
  timeZone: TIME_ZONE,
});
const dayFormat = new Intl.DateTimeFormat('en-SG', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: TIME_ZONE,
});

function formatTime(value) {
  return timeFormat.format(new Date(value));
}

function formatWindow(start, end) {
  return `${formatTime(start)} – ${formatTime(end)}`;
}

function formatMoney(cents) {
  return `$${(cents / 100).toFixed(2)}`;
}

function initialsOf(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('');
}

function isSafeImageUrl(url) {
  if (typeof url !== 'string' || url.trim() === '') return false;
  if (url.startsWith('/') && !url.startsWith('//')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/** Create an element with a class and (safe) text. */
function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function itemsSummary(order) {
  return order.items.map((item) => `${item.quantity} × ${item.name}`).join(', ');
}

let toastTimer;
function showToast(message, { error = false } = {}) {
  clearTimeout(toastTimer);
  el.toast.textContent = message;
  el.toast.classList.toggle('is-error', error);
  el.toast.classList.add('is-visible');
  toastTimer = setTimeout(() => el.toast.classList.remove('is-visible'), 3200);
}

function statusPill(status, node) {
  node.className = `db-status db-status--${status.toLowerCase()}`;
  node.textContent = STATUS_LABEL[status];
  return node;
}

/* ── Payment ────────────────────────────────────────────── */

/** True when the student already paid online (shared "payments" table). */
function isPaidOnline(order) {
  return Boolean(order.payment && order.payment.status === 'PAID');
}

/**
 * How the order is being paid for, in words the vendor can act on.
 * @returns {{paid: boolean, tag: string, label: string, hint: string}}
 */
function paymentInfo(order) {
  if (isPaidOnline(order)) {
    const method = METHOD_LABEL[order.payment.method] || 'online';
    return {
      paid: true,
      tag: 'Paid online',
      label: 'Paid online',
      hint: `Paid by ${method}. Nothing to take at the counter.`,
    };
  }
  if (order.payment) {
    // A payment row exists but didn't go through (e.g. FAILED): take it at the counter
    const status = String(order.payment.status || '').toLowerCase();
    return {
      paid: false,
      tag: 'Pay at counter',
      label: 'Take payment at the counter',
      hint: `The online payment is ${status || 'not complete'}, so collect it now.`,
    };
  }
  return {
    paid: false,
    tag: 'Pay at counter',
    label: 'Take payment at the counter',
    hint: 'Cash or PayNow at the stall.',
  };
}

/* ── Data helpers ───────────────────────────────────────── */

function flatten(result) {
  return (result.windows || []).flatMap((window) => window.orders);
}

function orderById(id) {
  return state.orders.find((order) => order.id === id) || null;
}

function readyOrders() {
  // The API already sorts by pickup window, then order number
  return state.orders.filter((order) => order.status === 'READY');
}

function collectedOrders() {
  return state.orders
    .filter((order) => order.status === 'COLLECTED')
    .sort((a, b) => new Date(b.collectedAt) - new Date(a.collectedAt));
}

/* ── Rendering: tiles and lists ─────────────────────────── */

function renderTiles() {
  const ready = readyOrders();
  const collected = collectedOrders();
  const due = ready.filter((order) => !isPaidOnline(order));
  const preparing = state.orders.filter((o) => o.status === 'CONFIRMED' || o.status === 'PREPARING');

  el.tileWaiting.textContent = String(ready.length);
  el.tileWaitingNote.textContent = `${ready.length - due.length} paid online`;
  el.tileToTake.textContent = formatMoney(due.reduce((sum, o) => sum + o.totalCents, 0));
  el.tileToTakeNote.textContent = `from ${due.length} ${due.length === 1 ? 'order' : 'orders'}`;
  el.tileHanded.textContent = String(collected.length);
  el.tileHandedNote.textContent = `${formatMoney(collected.reduce((s, o) => s + o.totalCents, 0))} in orders`;
  el.tilePreparing.textContent = String(preparing.length);
}

function orderRow(order, { done = false } = {}) {
  const li = make('li', 'ph-row');
  li.dataset.orderId = String(order.id);
  if (state.selected && state.selected.id === order.id) li.classList.add('is-selected');

  const body = make('div', 'ph-row__body');
  const who = order.customerName || 'Walk-in';
  const when = done
    ? `Collected ${formatTime(order.collectedAt)}`
    : `Pickup ${formatWindow(order.pickupWindowStart, order.pickupWindowEnd)}`;
  body.append(make('p', 'ph-row__who', `${who} · ${when}`), make('p', 'ph-row__items', itemsSummary(order)));

  const side = make('div', 'ph-row__side');
  const pay = paymentInfo(order);
  let tag;
  if (done) tag = make('span', 'ph-tag ph-tag--done', pay.paid ? 'Paid online' : 'Paid at counter');
  else tag = make('span', `ph-tag ${pay.paid ? 'ph-tag--paid' : 'ph-tag--due'}`, pay.tag);
  side.append(make('span', 'ph-row__amount', formatMoney(order.totalCents)), tag);

  li.append(make('p', 'ph-row__number', `#${order.orderNumber}`), body, side);

  if (!done) {
    const button = make('button', 'ml-btn db-btn--small', 'Hand over');
    button.type = 'button';
    button.dataset.action = 'select';
    button.setAttribute('aria-label', `Hand over order #${order.orderNumber}`);
    side.append(button);
  }
  return li;
}

function renderLists() {
  const ready = readyOrders();
  const collected = collectedOrders();

  el.readyList.replaceChildren(...ready.map((order) => orderRow(order)));
  el.readyEmpty.hidden = ready.length > 0;
  el.readyCount.textContent = ready.length ? String(ready.length) : '';

  el.collectedList.replaceChildren(...collected.map((order) => orderRow(order, { done: true })));
  el.collectedEmpty.hidden = collected.length > 0;
  el.collectedCount.textContent = collected.length ? String(collected.length) : '';
}

/* ── Rendering: the counter ─────────────────────────────── */

/** Show the order's details. Leaves what the vendor typed or ticked alone. */
function renderOrder() {
  const order = state.selected;
  el.deskEmpty.hidden = Boolean(order);
  el.deskOrder.hidden = !order;
  if (!order) return;

  el.orderHeading.textContent = `Order #${order.orderNumber}`;
  statusPill(order.status, el.orderStatus);
  const who = order.customerName ? ` · ${order.customerName}` : '';
  const ref = order.collectionReference ? ` · Ref ${order.collectionReference}` : '';
  el.orderMeta.textContent = `Pickup ${formatWindow(order.pickupWindowStart, order.pickupWindowEnd)}${who}${ref}`;

  el.orderItems.replaceChildren(
    ...order.items.map((item) => {
      const li = make('li', '');
      li.append(
        make('span', 'db-handover__qty', `${item.quantity} ×`),
        make('span', 'db-handover__name', item.name),
        make('span', 'db-handover__line', formatMoney(item.lineTotalCents)),
      );
      return li;
    }),
  );

  const pay = paymentInfo(order);
  el.orderPay.dataset.paid = String(pay.paid);
  el.orderPayLabel.textContent = pay.label;
  el.orderPayHint.textContent = pay.hint;
  el.orderAmount.textContent = formatMoney(order.totalCents);

  const ready = order.status === 'READY';
  el.collectForm.hidden = !ready;
  el.orderCloseRow.hidden = ready;
  el.orderState.hidden = ready;
  if (ready) {
    el.collectPaidLabel.textContent = pay.paid
      ? `Paid online (${formatMoney(order.totalCents)}), nothing to take`
      : `I've taken payment of ${formatMoney(order.totalCents)}`;
  } else if (order.status === 'CANCELLED') {
    el.orderState.textContent = `Cancelled${order.cancelledAt ? ` at ${formatTime(order.cancelledAt)}` : ''}. Don't hand this order over.`;
  } else if (order.status === 'COLLECTED') {
    el.orderState.textContent = `Already collected at ${formatTime(order.collectedAt)}. This order is closed.`;
  } else {
    el.orderState.textContent = `Not ready yet: this order is ${STATUS_LABEL[order.status].toLowerCase()}. Mark it ready on the Dashboard before handing it over.`;
  }
}

function selectOrder(order, { viaQr = false } = {}) {
  state.selected = order;
  state.viaQr = viaQr;
  el.collectForm.reset();
  el.collectError.textContent = '';
  el.findError.textContent = '';
  el.qrError.textContent = '';
  // Paid online: the payment check is already done
  el.collectPaid.checked = isPaidOnline(order);
  // A valid pickup QR already proves the order number, so step 1 is done for the vendor
  el.qrVerified.hidden = !viaQr;
  el.collectNumberRow.hidden = viaQr;
  if (viaQr) el.collectNumber.value = String(order.orderNumber);
  renderOrder();
  renderLists();
  if (order.status === 'READY') (viaQr ? el.collectPaid : el.collectNumber).focus();
  if (window.matchMedia('(max-width: 900px)').matches) {
    el.deskOrder.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function clearOrder() {
  state.selected = null;
  state.viaQr = false;
  el.collectForm.reset();
  el.collectError.textContent = '';
  renderOrder();
  renderLists();
  el.findInput.focus();
}

/* ── Events ─────────────────────────────────────────────── */

function onListClick(event) {
  const button = event.target.closest('button[data-action="select"]');
  if (!button) return;
  const order = orderById(Number(button.closest('.ph-row').dataset.orderId));
  if (order) selectOrder(order);
}

async function onFind(event) {
  event.preventDefault();
  const number = el.findInput.value.trim().replace(/^#/, '');
  el.findError.textContent = '';
  if (!/^\d{1,6}$/.test(number)) {
    el.findError.textContent = 'Enter the order number, e.g. 1042.';
    el.findInput.focus();
    return;
  }
  try {
    const order = await api.byNumber(state.vendorId, number);
    el.findInput.value = '';
    selectOrder(order);
  } catch (error) {
    el.findError.textContent = error.message;
  }
}

async function onCollect(event) {
  event.preventDefault();
  if (state.busy || !state.selected) return;
  const order = state.selected;
  const typed = el.collectNumber.value.trim().replace(/^#/, '');
  el.collectError.textContent = '';

  if (!/^\d{1,6}$/.test(typed)) {
    el.collectError.textContent = "Type the order number shown on the student's screen.";
    el.collectNumber.focus();
    return;
  }
  if (!el.collectPaid.checked) {
    el.collectError.textContent = 'Take payment first, then tick the payment box.';
    return;
  }
  if (!el.collectHanded.checked) {
    el.collectError.textContent = 'Hand over the food, then tick the food box.';
    return;
  }

  state.busy = true;
  el.collectButton.disabled = true;
  try {
    const updated = await api.collect(state.vendorId, order.id, {
      orderNumber: Number(typed),
      paymentReceived: true,
      foodHandedOver: true,
    });
    showToast(`#${updated.orderNumber} handed over`);
    state.selected = null;
    state.viaQr = false;
    el.collectForm.reset();
    await refresh();
    renderOrder();
    el.findInput.focus();
  } catch (error) {
    el.collectError.textContent = error.message;
    if (error.status === 409 && !/doesn't match/.test(error.message)) {
      // Collected or cancelled elsewhere: show the order as it is now
      await refresh();
      el.collectError.textContent = error.message;
    }
  } finally {
    state.busy = false;
    el.collectButton.disabled = false;
  }
}

/* ── Pickup QR (vendor_qr) ──────────────────────────────── */

/** Check a scanned or pasted code with the server and open its order at the counter. */
let qrChecking = false;
async function checkPickupCode(raw) {
  const code = String(raw || '').trim();
  if (qrChecking) return; // a scanner's trailing Enter while the first check is running
  el.qrError.textContent = '';
  if (!PICKUP_CODE.test(code)) {
    el.qrError.textContent = "That isn't a Makan Liao pickup QR. Scan it again.";
    el.qrInput.select();
    return;
  }
  qrChecking = true;
  try {
    const order = await api.reviewQr(state.vendorId, code);
    el.qrInput.value = '';
    if (order.status !== 'READY') {
      // Show it anyway: the counter explains why it can't be handed over yet
      selectOrder(order);
      return;
    }
    selectOrder(order, { viaQr: true });
    showToast(`Pickup QR OK: order #${order.orderNumber}`);
  } catch (error) {
    el.qrError.textContent = error.message;
    el.qrInput.select();
  } finally {
    qrChecking = false;
  }
}

function onQrSubmit(event) {
  event.preventDefault();
  // Empty after a scan already went through: nothing to do
  if (el.qrInput.value.trim() === '') return;
  checkPickupCode(el.qrInput.value);
}

// USB/Bluetooth scanners "type" the code; check as soon as a whole code is in the box
function onQrInput() {
  el.qrError.textContent = '';
  if (PICKUP_CODE.test(el.qrInput.value.trim())) checkPickupCode(el.qrInput.value);
}

function cameraSupported() {
  return Boolean(window.isSecureContext && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
}

let jsQrLoading = null;
function loadJsQr() {
  if (window.jsQR) return Promise.resolve(window.jsQR);
  if (!jsQrLoading) {
    jsQrLoading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = JSQR_SRC;
      script.onload = () => resolve(window.jsQR);
      script.onerror = () => {
        jsQrLoading = null;
        reject(new Error("Couldn't load the QR reader. Use a scanner or paste the code."));
      };
      document.head.appendChild(script);
    });
  }
  return jsQrLoading;
}

/** The browser's own QR reader when it has one (Chrome on Android/macOS), else jsQR. */
async function makeDetector() {
  if ('BarcodeDetector' in window) {
    try {
      const formats = await window.BarcodeDetector.getSupportedFormats();
      if (formats.includes('qr_code')) {
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        return async (video) => {
          const codes = await detector.detect(video);
          return codes.length ? codes[0].rawValue : null;
        };
      }
    } catch {
      /* fall through to jsQR */
    }
  }
  const jsQR = await loadJsQr();
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  return async (video) => {
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!width || !height) return null;
    canvas.width = width;
    canvas.height = height;
    context.drawImage(video, 0, 0, width, height);
    const found = jsQR(context.getImageData(0, 0, width, height).data, width, height, {
      inversionAttempts: 'dontInvert',
    });
    return found ? found.data : null;
  };
}

function stopCamera() {
  const camera = state.camera;
  state.camera = null;
  if (!camera) return;
  cancelAnimationFrame(camera.frame);
  if (camera.stream) camera.stream.getTracks().forEach((track) => track.stop());
  el.cameraVideo.srcObject = null;
}

async function openCamera() {
  el.cameraError.textContent = '';
  el.cameraHint.textContent = 'Starting the camera…';
  el.cameraDialog.showModal();
  const camera = { stream: null, frame: 0 };
  state.camera = camera;

  try {
    const [stream, detect] = await Promise.all([
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }),
      makeDetector(),
    ]);
    if (state.camera !== camera) {
      // Closed while starting
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    camera.stream = stream;
    el.cameraVideo.srcObject = stream;
    await el.cameraVideo.play();
    el.cameraHint.textContent = "Hold the student's QR inside the frame.";

    let reading = false;
    const tick = async () => {
      if (state.camera !== camera) return;
      if (!reading && el.cameraVideo.readyState >= 2) {
        reading = true;
        try {
          const value = await detect(el.cameraVideo);
          if (value && state.camera === camera) {
            if (PICKUP_CODE.test(value.trim())) {
              closeCamera();
              await checkPickupCode(value);
              return;
            }
            el.cameraError.textContent = "That QR isn't a Makan Liao pickup QR.";
          }
        } catch {
          /* a bad frame; try the next one */
        }
        reading = false;
      }
      camera.frame = requestAnimationFrame(tick);
    };
    camera.frame = requestAnimationFrame(tick);
  } catch (error) {
    stopCamera();
    el.cameraHint.textContent = '';
    el.cameraError.textContent =
      error && error.name === 'NotAllowedError'
        ? 'Camera access was blocked. Allow the camera for this site, or use a scanner.'
        : error && error.name === 'NotFoundError'
          ? 'No camera found. Use a QR scanner or paste the code instead.'
          : (error && error.message) || "Couldn't start the camera.";
  }
}

function closeCamera() {
  stopCamera();
  if (el.cameraDialog.open) el.cameraDialog.close();
}

/* ── Loading ────────────────────────────────────────────── */

function renderHeader(vendor) {
  el.headerName.textContent = vendor.stallName;
  document.title = `Payment & pickup handover · ${vendor.stallName} · Makan Liao? for vendors`;
  el.headerLogo.alt = `${vendor.stallName} logo`;
  const fallback = () => {
    el.headerLogo.hidden = true;
    el.headerFallback.hidden = false;
    el.headerFallback.textContent = initialsOf(vendor.stallName);
  };
  if (!isSafeImageUrl(vendor.logoUrl)) {
    fallback();
    return;
  }
  el.headerLogo.onerror = fallback;
  el.headerLogo.onload = () => {
    el.headerLogo.hidden = false;
    el.headerFallback.hidden = true;
  };
  el.headerLogo.src = vendor.logoUrl;
}

async function refresh() {
  try {
    const result = await api.orders(state.vendorId);
    state.orders = flatten(result);
    el.todayLabel.textContent = dayFormat.format(new Date(`${result.date}T12:00:00+08:00`));
    el.updatedLabel.textContent = `Updated ${formatTime(new Date())}`;

    // Keep the open order in step (it may have been collected or cancelled elsewhere)
    if (state.selected) {
      const fresh = orderById(state.selected.id);
      if (fresh) {
        state.selected = fresh;
        renderOrder();
      }
    }
    renderTiles();
    renderLists();
  } catch (error) {
    el.updatedLabel.textContent = "Couldn't refresh. Retrying…";
    if (state.orders.length === 0) {
      showToast(`We couldn't load today's orders: ${error.message}`, { error: true });
    }
  }
}

function cacheElements() {
  const byId = (id) => document.getElementById(id);
  Object.assign(el, {
    headerLogo: byId('vendorLogo'),
    headerFallback: byId('vendorLogoFallback'),
    headerLogoWrap: byId('vendorLogoWrap'),
    headerName: byId('vendorStallName'),
    backLink: byId('backLink'),
    panel: byId('handoverPanel'),
    signedOut: byId('signedOutPanel'),
    todayLabel: byId('todayLabel'),
    updatedLabel: byId('updatedLabel'),
    tileWaiting: byId('tileWaiting'),
    tileWaitingNote: byId('tileWaitingNote'),
    tileToTake: byId('tileToTake'),
    tileToTakeNote: byId('tileToTakeNote'),
    tileHanded: byId('tileHanded'),
    tileHandedNote: byId('tileHandedNote'),
    tilePreparing: byId('tilePreparing'),
    findForm: byId('findForm'),
    findInput: byId('findInput'),
    findError: byId('findError'),
    deskEmpty: byId('deskEmpty'),
    deskOrder: byId('deskOrder'),
    orderHeading: byId('orderHeading'),
    orderStatus: byId('orderStatus'),
    orderMeta: byId('orderMeta'),
    orderItems: byId('orderItems'),
    orderPay: byId('orderPay'),
    orderPayLabel: byId('orderPayLabel'),
    orderPayHint: byId('orderPayHint'),
    orderAmount: byId('orderAmount'),
    orderState: byId('orderState'),
    orderCloseRow: byId('orderCloseRow'),
    collectForm: byId('collectForm'),
    collectNumber: byId('collectNumber'),
    collectPaid: byId('collectPaid'),
    collectPaidLabel: byId('collectPaidLabel'),
    collectHanded: byId('collectHanded'),
    collectError: byId('collectError'),
    collectButton: byId('collectButton'),
    collectNumberRow: byId('collectNumberRow'),
    qrVerified: byId('qrVerified'),
    qrForm: byId('qrForm'),
    qrInput: byId('qrInput'),
    qrError: byId('qrError'),
    cameraButton: byId('cameraButton'),
    cameraDialog: byId('cameraDialog'),
    cameraVideo: byId('cameraVideo'),
    cameraHint: byId('cameraHint'),
    cameraError: byId('cameraError'),
    cameraCancel: byId('cameraCancel'),
    readyList: byId('readyList'),
    readyEmpty: byId('readyEmpty'),
    readyCount: byId('readyCount'),
    collectedList: byId('collectedList'),
    collectedEmpty: byId('collectedEmpty'),
    collectedCount: byId('collectedCount'),
    toast: byId('toast'),
  });
}

function bindEvents() {
  el.findForm.addEventListener('submit', onFind);
  el.qrForm.addEventListener('submit', onQrSubmit);
  el.qrInput.addEventListener('input', onQrInput);
  el.cameraButton.hidden = !cameraSupported();
  el.cameraButton.addEventListener('click', openCamera);
  el.cameraCancel.addEventListener('click', closeCamera);
  // Esc closes the dialog; make sure the camera light goes off too
  el.cameraDialog.addEventListener('close', stopCamera);
  el.collectForm.addEventListener('submit', onCollect);
  el.readyList.addEventListener('click', onListClick);
  el.deskOrder
    .querySelectorAll('[data-clear]')
    .forEach((button) => button.addEventListener('click', clearOrder));
  [el.collectNumber, el.collectPaid, el.collectHanded].forEach((input) =>
    input.addEventListener('input', () => {
      el.collectError.textContent = '';
    }),
  );
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refresh();
  });
  window.addEventListener('pagehide', stopCamera);
}

function showSignedOut() {
  el.panel.hidden = true;
  el.backLink.hidden = true;
  el.headerLogoWrap.hidden = true;
  el.headerName.textContent = 'Makan Liao?';
  el.signedOut.hidden = false;
}

async function init() {
  cacheElements();
  bindEvents();

  state.vendorId = await resolveVendorId();
  if (state.vendorId === null) {
    showSignedOut();
    return;
  }

  try {
    renderHeader(await api.vendor(state.vendorId));
  } catch (error) {
    if (error.status === 404 || error.status === 400) {
      sessionStorage.removeItem(SESSION_KEY);
      showSignedOut();
      return;
    }
  }

  renderOrder();
  await refresh();
  // Orders turn Ready while the vendor works; keep the lists current
  state.refreshTimer = setInterval(() => {
    if (document.visibilityState === 'visible' && !state.busy) refresh();
  }, REFRESH_MS);
}

document.addEventListener('DOMContentLoaded', init);
