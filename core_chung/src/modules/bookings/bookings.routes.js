/* TV4 - bản tối thiểu: POST /bookings/lookup để guest có quyền xem vé của đơn (API 7.2) */
const express = require('express');
const Joi = require('joi');
const { validate } = require('../../middlewares/validate');
const { limiter } = require('../../middlewares/rateLimit');
const { sendSuccess, sendError } = require('../../utils/response');
const { lookupBooking } = require('./index');

const router = express.Router();
const schema = Joi.object({
  booking_code: Joi.string().trim().uppercase().length(8).required(),
  contact: Joi.string().trim().max(255).required(),
});

router.post('/bookings/lookup',
  limiter({ windowMs: 15 * 60 * 1000, limit: 10 }),
  validate(schema),
  async (req, res) => {
    const b = await lookupBooking(req.valid.body.booking_code, req.valid.body.contact);
    if (!b) return sendError(res, 404, 'BOOKING_NOT_FOUND', 'Không tìm thấy đơn với thông tin đã nhập');
    req.session.guestBookings = [...new Set([...(req.session.guestBookings || []), b.booking_code])];
    return sendSuccess(res, { booking_code: b.booking_code, status: b.status, total_amount: b.total_amount }, 'OK');
  });

module.exports = router;
