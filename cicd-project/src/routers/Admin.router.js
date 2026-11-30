const express = require('express');
const {
  getMetrics,
  listMetricRecords,
  listStallAlerts,
  assignStall,
  listUnownedStalls,
  listStalls,
  listFoodCourts,
  createStall,
  updateStall,
  updateStallStatus,
  deleteStall,
  listAccounts,
  updateAccounts,
  updateAccountStatus,
  updateAccountRole,
} = require('../controllers/Admin.controller');

const router = express.Router();

// Mount admin session middleware on this router once sign-in is integrated.
router.get('/accounts', listAccounts);
router.patch('/accounts', updateAccounts);
router.patch('/accounts/:id/status', updateAccountStatus);
router.patch('/accounts/:id/role', updateAccountRole);

router.get('/food-courts', listFoodCourts);
router.get('/stalls', listStalls);
router.post('/stalls', createStall);
router.patch('/stalls/:id', updateStall);
router.patch('/stalls/:id/status', updateStallStatus);
router.delete('/stalls/:id', deleteStall);
router.get('/stalls/unowned', listUnownedStalls);
router.put('/accounts/:id/stalls/:stallId', assignStall);
router.get('/alerts', listStallAlerts);
router.get('/metrics', getMetrics);
router.get('/metrics/:metric', listMetricRecords);

module.exports = router;
