'use strict';
const rateLimit = require('express-rate-limit');
const { sendError } = require('../utils/response');
const limiter = ({ windowMs = 15 * 60 * 1000, limit = 60 } = {}) => rateLimit({
  windowMs, limit, standardHeaders: 'draft-7', legacyHeaders: false,
  handler: (_req, res) => sendError(res, 429, 'RATE_LIMITED', 'Bạn thao tác quá nhanh, vui lòng thử lại sau'),
});
module.exports = {
  limiter,
  lookupLimiter: limiter({ windowMs: 15 * 60 * 1000, limit: 10 }),
  seatHoldLimiter: limiter({ windowMs: 60 * 1000, limit: 30 }),
};
