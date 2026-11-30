const express = require('express');
const { getAllStalls, getStallById, discoverStalls } = require('../../models/Customer/CustomerStall.model');
const { getMenuItemsByStallId } = require('../../models/Customer/Customer.MenuItem.model');
const { getUpcomingWindowsByStallId } = require('../../models/Customer/CustomerPickupWindow.model');
const { authenticate, requireRole } = require('../../middleware/auth');
const { ERROR_CODES, mapError } = require('../../utils/errors');
const parseId = require('../../utils/parseId');

const router = express.Router();
// Public, read-only discovery route must precede /:id.
router.get('/discover', async (req, res, next) => {
  try {
    const { q = '', cuisine = 'all', court = '' } = req.query;
    if (typeof q !== 'string' || q.length > 100 ||
        typeof court !== 'string' || court.length > 100 ||
        typeof cuisine !== 'string' || cuisine.length > 100 ||
        !/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(cuisine)) {
      return next(mapError(ERROR_CODES.INVALID_INPUT, 'Invalid catalogue filters'));
    }
    const stalls = await discoverStalls({ q: q.trim(), cuisine: cuisine.toLowerCase(), court: court.trim() });
    return res.set('Cache-Control', 'no-store').status(200).json(stalls);
  } catch (err) {
    return next(err);
  }
});

router.get('/:id/menu', async (req, res, next) => {
  try {
    const stallId = parseId(req.params.id);
    if (stallId === null) {
      return next(mapError(ERROR_CODES.INVALID_INPUT, 'Invalid stall ID'));
    }
    const stall = await getStallById(stallId);
    if (!stall) {
      return next(mapError(ERROR_CODES.NOT_FOUND, 'Stall not found'));
    }
    const items = await getMenuItemsByStallId(stall.id);
    return res.status(200).json(items);
  } catch (err) {
    return next(err);
  }
});

router.get(
  '/:id/windows',
  authenticate,
  requireRole('customer', 'vendor', 'admin', 'staff'),
  async (req, res, next) => {
    try {
      const stallId = parseId(req.params.id);
      if (stallId === null) {
        return next(mapError(ERROR_CODES.INVALID_INPUT, 'Invalid stall ID'));
      }
      const stall = await getStallById(stallId);
      if (!stall) {
        return next(mapError(ERROR_CODES.NOT_FOUND, 'Stall not found'));
      }
      const windows = await getUpcomingWindowsByStallId(stall.id);
      return res.status(200).json(windows);
    } catch (err) {
      return next(err);
    }
  },
);
router.get('/:id', async (req, res, next) => {
  try {
    const stallId = parseId(req.params.id);
    if (stallId === null) {
      return next(mapError(ERROR_CODES.INVALID_INPUT, 'Invalid stall ID'));
    }
    const stall = await getStallById(stallId);
    if (!stall) {
      return next(mapError(ERROR_CODES.NOT_FOUND, 'Stall not found'));
    }
    return res.status(200).json(stall);
  } catch (err) {
    return next(err);
  }
});
router.get('/', async (req, res, next) => {
  try {
    const stalls = await getAllStalls();
    return res.status(200).json(stalls);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
