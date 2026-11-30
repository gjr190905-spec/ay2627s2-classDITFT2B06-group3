const express = require('express');
const {
  getMetrics,
  listAccounts,
  updateAccountStatus,
} = require('../controllers/Admin.controller');

const router = express.Router();

// Mount admin session middleware on this router once sign-in is integrated.
router.get('/accounts', listAccounts);
router.patch('/accounts/:id/status', updateAccountStatus);

router.get('/metrics', getMetrics);

module.exports = router;
