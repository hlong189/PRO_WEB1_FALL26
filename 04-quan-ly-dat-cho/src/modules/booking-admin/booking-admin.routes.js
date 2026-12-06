const express = require('express');
const c = require('./booking-admin.controller');
const { requireRole } = require('../../middlewares/auth');
const { validate } = require('../../middlewares/validate');
const { listSchema, codeParam, cancelSchema } = require('./booking-admin.validation');

const router = express.Router();
const admin = requireRole('admin');

router.get('/admin/bookings', admin, validate(listSchema, 'query'), c.list);
router.get('/admin/bookings/:booking_code', admin, validate(codeParam, 'params'), c.detail);
router.patch('/admin/bookings/:booking_code/cancel', admin,
  validate(codeParam, 'params'), validate(cancelSchema), c.cancel);

module.exports = router;
