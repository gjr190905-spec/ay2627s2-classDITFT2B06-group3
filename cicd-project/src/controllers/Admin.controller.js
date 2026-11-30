const createError = require('http-errors');
const Admin = require('../models/Admin.model');
const adminService = require('../services/Admin.service');

const accountRoles = ['customer', 'staff', 'vendor', 'admin'];
const loopbackAddresses = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];

async function listAccounts(req, res) {
  const accounts = await Admin.listAccounts();
  res.json(accounts);
}

function parseAccountId(id) {
  if (!/^[1-9]\d*$/.test(id) || Number(id) > 2147483647) {
    throw createError(400, 'Account ID must be a positive integer.');
  }
  return Number(id);
}

async function updateAccountStatus(req, res) {
  const id = parseAccountId(req.params.id);
  const isActive = req.body?.isActive;
  if (typeof isActive !== 'boolean') {
    throw createError(400, 'isActive must be true or false.');
  }

  const account = await Admin.updateAccountStatus(id, isActive);
  if (!account) {
    throw createError(404, 'Account not found.');
  }

  res.json(account);
}

async function updateAccountRole(req, res) {
  // Temporary development restriction until the router has admin session middleware.
  if (process.env.NODE_ENV === 'production' || !loopbackAddresses.includes(req.socket.remoteAddress)) {
    throw createError(403, 'Role editing is available only from the local development server.');
  }

  const id = parseAccountId(req.params.id);
  const role = req.body?.role;
  if (!accountRoles.includes(role)) {
    throw createError(400, 'Role must be customer, staff, vendor, or admin.');
  }

  const account = await Admin.updateAccountRole(id, role);
  if (!account) {
    throw createError(404, 'Account not found.');
  }

  res.json(account);
}

async function getMetrics(req, res) {
  const metrics = await adminService.getMetrics();
  res.json(metrics);
}

async function assignStall(req, res) {
  if (process.env.NODE_ENV === 'production' || !loopbackAddresses.includes(req.socket.remoteAddress)) {
    throw createError(403, 'Stall assignment is available only from the local development server.');
  }
  const accountId = parseAccountId(req.params.id);
  const { stallId } = req.params;
  if (!/^[1-9]\d*$/.test(stallId) || Number(stallId) > 2147483647) {
    throw createError(400, 'Stall ID must be a positive integer.');
  }
  const stall = await adminService.assignStall(accountId, Number(stallId));
  res.json(stall);
}

async function listUnownedStalls(req, res) {
  res.json(await Admin.listUnownedStalls());
}

async function listStalls(req, res) {
  res.json(await Admin.listStalls());
}

async function listFoodCourts(req, res) {
  res.json(await Admin.listFoodCourts());
}

async function updateStall(req, res) {
  if (process.env.NODE_ENV === 'production' || !loopbackAddresses.includes(req.socket.remoteAddress)) {
    throw createError(403, 'Stall editing is available only from the local development server.');
  }
  const { id } = req.params;
  if (!/^[1-9]\d*$/.test(id) || Number(id) > 2147483647) {
    throw createError(400, 'Stall ID must be a positive integer.');
  }
  res.json(await adminService.updateStall(Number(id), req.body ?? {}));
}

async function listMetricRecords(req, res) {
  if (process.env.NODE_ENV === 'production' || !loopbackAddresses.includes(req.socket.remoteAddress)) {
    throw createError(403, 'Overview details are available only from the local development server.');
  }
  res.set('Cache-Control', 'no-store');
  res.json(await adminService.listMetricRecords(req.params.metric));
}

async function updateAccounts(req, res) {
  if (process.env.NODE_ENV === 'production' || !loopbackAddresses.includes(req.socket.remoteAddress)) {
    throw createError(403, 'Account editing is available only from the local development server.');
  }
  res.json(await adminService.updateAccounts(req.body?.changes));
}

async function listStallAlerts(req, res) {
  if (process.env.NODE_ENV === 'production' || !loopbackAddresses.includes(req.socket.remoteAddress)) {
    throw createError(403, 'Stall alerts are available only from the local development server.');
  }
  res.set('Cache-Control', 'no-store');
  res.json(await Admin.listStallAlerts());
}

module.exports = { listStallAlerts, updateAccounts, listMetricRecords, listFoodCourts, updateStall, listStalls, listUnownedStalls, assignStall, getMetrics, listAccounts, updateAccountStatus, updateAccountRole };
