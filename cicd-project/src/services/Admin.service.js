const createError = require('http-errors');
const Admin = require('../models/Admin.model');

function getMetrics() {
  return Admin.getMetrics();
}

async function assignStall(accountId, stallId) {
  const stall = await Admin.assignStall(accountId, stallId);
  if (!stall) {
    throw createError(409, 'Choose an existing vendor account and a stall without another owner.');
  }
  return stall;
}

module.exports = { getMetrics, assignStall };
