const Admin = require('../models/Admin.model');

async function listAccounts(req, res) {
  const accounts = await Admin.listAccounts();
  res.json(accounts);
}

module.exports = { listAccounts };
