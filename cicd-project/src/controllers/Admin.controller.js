const createError = require('http-errors');
const Admin = require('../models/Admin.model');
const adminService = require('../services/Admin.service');

async function listAccounts(req, res) {
  const accounts = await Admin.listAccounts();
  res.json(accounts);
}

async function updateAccountStatus(req, res) {
  const { id } = req.params;
  if (!/^[1-9]\d*$/.test(id) || Number(id) > 2147483647) {
    throw createError(400, 'Account ID must be a positive integer.');
  }

  const isActive = req.body?.isActive;
  if (typeof isActive !== 'boolean') {
    throw createError(400, 'isActive must be true or false.');
  }

  const account = await Admin.updateAccountStatus(Number(id), isActive);
  if (!account) {
    throw createError(404, 'Account not found.');
  }

  res.json(account);
}

async function getMetrics(req, res) {
  const metrics = await adminService.getMetrics();
  res.json(metrics);
}

module.exports = { getMetrics, listAccounts, updateAccountStatus };
