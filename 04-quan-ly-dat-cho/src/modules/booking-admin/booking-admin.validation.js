const Joi = require('joi');
const { BOOKING_CODE_RE } = require('../tickets/tickets.constants');

const dateStr = Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/);

const listSchema = Joi.object({
  status: Joi.string().valid('pending', 'confirmed', 'cancelled', 'expired'),
  trip_id: Joi.number().integer().positive(),
  q: Joi.string().trim().max(100),
  date_from: dateStr, date_to: dateStr,
  sort_by: Joi.string().valid('created_at', 'total_amount', 'departure_at').default('created_at'),
  sort_order: Joi.string().valid('asc', 'desc').default('desc'),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
});

const codeParam = Joi.object({
  booking_code: Joi.string().trim().uppercase().pattern(BOOKING_CODE_RE).required()
    .messages({ 'string.pattern.base': 'Mã đặt chỗ không hợp lệ' }),
});

const cancelSchema = Joi.object({
  refund_percent: Joi.number().integer().min(0).max(100),
  reason: Joi.string().trim().max(255),
});

module.exports = { listSchema, codeParam, cancelSchema };
