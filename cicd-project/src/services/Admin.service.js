const Admin = require('../models/Admin.model');

function getMetrics() {
  return Admin.getMetrics();
}

module.exports = { getMetrics };
