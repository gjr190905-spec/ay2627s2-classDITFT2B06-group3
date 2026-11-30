const express = require('express');
const {
  getMetrics,
  assignStall,
  listUnownedStalls,
  listAccounts,
  updateAccountStatus,
  updateAccountRole,
} = require('../controllers/Admin.controller');

const router = express.Router();

// Mount admin session middleware on this router once sign-in is integrated.
router.get('/accounts', listAccounts);
router.patch('/accounts/:id/status', updateAccountStatus);
router.patch('/accounts/:id/role', updateAccountRole);

router.get('/stalls/unowned', listUnownedStalls);
router.put('/accounts/:id/stalls/:stallId', assignStall);
router.get('/metrics', getMetrics);

module.exports = router;
