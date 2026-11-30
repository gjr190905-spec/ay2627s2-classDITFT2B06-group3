const express = require('express');
const { requireAuthentication, requireRole } = require('../middleware/access-control');
const {
  listPublishedFaqs,
  listAllFaqs,
  createFaq,
  updateFaq,
  setFaqPublished,
  deleteFaq,
} = require('../models/Faq.model');

const router = express.Router();
const adminOnly = [requireAuthentication, requireRole('admin')];

// Public: get published FAQs
router.get('/', async (req, res, next) => {
  try {
    const faqs = await listPublishedFaqs(req.query.category);
    res.json(faqs);
  } catch (error) {
    next(error);
  }
});

// Admin: get all FAQs, including unpublished
router.get('/all', ...adminOnly, async (req, res, next) => {
  try {
    const faqs = await listAllFaqs();
    res.json(faqs);
  } catch (error) {
    next(error);
  }
});

// Admin: create an FAQ
router.post('/', ...adminOnly, async (req, res, next) => {
  try {
    const faq = await createFaq(req.body);
    res.status(201).json(faq);
  } catch (error) {
    next(error);
  }
});

// Admin: publish or unpublish an FAQ (a separate, deliberate action)
router.patch('/:id/published', ...adminOnly, async (req, res, next) => {
  try {
    const faq = await setFaqPublished(req.params.id, req.body.isPublished);
    res.json(faq);
  } catch (error) {
    next(error);
  }
});

// Admin: update an FAQ
router.put('/:id', ...adminOnly, async (req, res, next) => {
  try {
    const faq = await updateFaq(req.params.id, req.body);
    res.json(faq);
  } catch (error) {
    next(error);
  }
});

// Admin: delete an FAQ
router.delete('/:id', ...adminOnly, async (req, res, next) => {
  try {
    await deleteFaq(req.params.id);
    res.json({ message: 'FAQ deleted successfully.' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
