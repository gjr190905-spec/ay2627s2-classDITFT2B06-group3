'use strict';
const express = require('express');
const { requireRole } = require('../middleware/access-control');
const { requireSameOrigin, requireCsrf } = require('../middleware/auth-session');
const guide = require('../models/HowItWorks.model');
const router = express.Router();
router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
const wrap = fn => async (req, res, next) => { try { await fn(req, res); } catch (error) { next(error); } };
router.get('/', wrap(async (_req, res) => res.json(await guide.get())));
router.put('/', requireRole('admin'), requireSameOrigin, requireCsrf, wrap(async (req, res) => {
  if (!req.is('application/json')) return res.status(400).json({ error: 'JSON content required.' });
  return res.json(await guide.update(req.body));
}));
module.exports = router;
