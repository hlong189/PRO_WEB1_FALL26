const express = require('express');
const tickets = require('../tickets');
const c = require('./ticket-email.controller');
const { limiter } = require('../../middlewares/rateLimit');

const router = express.Router();

// Chức năng 3 - Email vé: gửi lại email. 3 lần/giờ/đơn (API 2.9).
// Đặt SAU kiểm tra quyền để người lạ không làm cạn hạn mức của chủ đơn.
router.post('/bookings/:booking_code/resend-tickets',
  tickets.loadOwnedBooking,
  limiter({ windowMs: 60 * 60 * 1000, limit: 3, keyGenerator: (req) => req.params.booking_code.toUpperCase(),
            message: 'Bạn đã yêu cầu gửi lại vé quá 3 lần trong 1 giờ' }),
  c.resend);

module.exports = router;
