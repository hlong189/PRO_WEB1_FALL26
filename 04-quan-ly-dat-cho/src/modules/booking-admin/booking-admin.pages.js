const express = require('express');
const { requireRole } = require('../../middlewares/auth');
const { validate } = require('../../middlewares/validate');
const { listSchema, codeParam } = require('./booking-admin.validation');
const service = require('./booking-admin.service');

const router = express.Router();
const admin = requireRole('admin');

router.get('/admin/bookings', admin, validate(listSchema, 'query'), async (req, res) => {
  const data = await service.list(req.valid.query);
  res.render('admin/bookings/index', { layout: 'layouts/admin', title: 'Quản lý đặt chỗ', q: req.valid.query, data });
});
router.get('/admin/bookings/:booking_code', admin, validate(codeParam, 'params'), async (req, res) => {
  const b = await service.detail(req.valid.params.booking_code);
  res.render('admin/bookings/detail', { layout: 'layouts/admin', title: `Đơn ${b.booking_code}`, b });
});
module.exports = router;
