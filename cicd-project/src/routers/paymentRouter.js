const express = require('express');
const { pool } = require('../models/db');

const {
  getPaymentByOrderId,
  processPayment
} = require('../models/paymentModel');

const router = express.Router();

// Get payment details
router.get('/:orderId', (req, res, next) => {
  const orderId = Number(req.params.orderId);

  if (!Number.isInteger(orderId) || orderId <= 0) {
    return res.status(400).json({
      error: 'Invalid order ID'
    });
  }

  getPaymentByOrderId(orderId, req.user.id)
    .then((payment) => {
      if (!payment) {
        return res.status(404).json({
          error: 'Payment not found'
        });
      }

      res.status(200).json(payment);
    })
    .catch(next);
});

// Simulate payment
router.post('/:orderId/simulate', async (req, res, next) => {
  const orderId = Number(req.params.orderId);
  const paymentMethod = req.body.paymentMethod;
  const paymentStatus = req.body.paymentStatus;

  if (!Number.isInteger(orderId) || orderId <= 0) {
    return res.status(400).json({
      error: 'Invalid order ID'
    });
  }

  if (!['CARD', 'PAYNOW', 'CASH'].includes(paymentMethod)) {
    return res.status(400).json({
      error: 'Invalid payment method'
    });
  }

  if (!['PAID', 'FAILED'].includes(paymentStatus)) {
    return res.status(400).json({
      error: 'Invalid payment status'
    });
  }

  try {
    // Ensure a PENDING payment record exists for the order and customer.
    let payment = await getPaymentByOrderId(orderId, req.user.id);

    if (!payment) {
      // Look up order total to store in the payment record.
      const orderRes = await pool.query(
        'SELECT totalCents FROM "Order" WHERE id = $1',
        [orderId]
      );
      const totalCents = orderRes.rows.length > 0 ? orderRes.rows[0].totalCents : 0;
      const amount = totalCents / 100;

      const { rows } = await pool.query(
        `INSERT INTO payments (order_id, amount, payment_status, payment_method, customer_id)
         VALUES ($1, $2, 'PENDING', $3, $4)
         RETURNING *`,
        [orderId, amount, paymentMethod, req.user.id]
      );
      payment = rows[0];
    }

    // Prevent overwriting an already-finalised payment.
    if (payment.payment_status !== 'PENDING') {
      const statusText =
        payment.payment_status === 'PAID'
          ? 'Payment already completed.'
          : 'Payment failed.';
      return res.status(400).json({ error: statusText });
    }

    const result = await processPayment(orderId, paymentMethod, paymentStatus, req.user.id);
    res.status(200).json({
      message: payment.payment_status === 'PAID' ? 'Payment successful' : 'Payment failed',
      payment: result
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;