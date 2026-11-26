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

loadAdminMetrics();