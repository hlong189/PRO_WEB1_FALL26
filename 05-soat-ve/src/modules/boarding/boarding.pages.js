/* Trang SSR cho nhân viên soát vé (layout `staff`, Bootstrap) */
const express = require('express');
const { requireRole } = require('../../middlewares/auth');
const trips = require('../trips');
const service = require('./boarding.service');
const { E } = require('../../utils/errors');

const router = express.Router();
const guard = requireRole('staff', 'admin');

router.get('/staff/trips', guard, async (req, res) => {
  const items = await trips.listStaffTrips(req.user);
  res.render('staff/trips', { layout: 'layouts/staff', title: 'Chuyến được phân công', items });
});

router.get('/staff/trips/:id/passengers', guard, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw E.notFound();
  const trip = await service.assertTripAccess(req.user, id);       // 403 nếu chưa được phân công
  const data = await service.listPassengers(id);
  res.render('staff/passengers', { layout: 'layouts/staff', title: 'Soát vé', trip, data });
});

module.exports = router;
