const express = require('express');
const { requireRole } = require('../../middlewares/auth');
const { validate } = require('../../middlewares/validate');
const { reportQuerySchema } = require('../reports-common');
const service = require('./dashboard.service');
const revenueReport = require('../revenue-report');
const ticketStats = require('../ticket-stats');
const occupancy = require('../occupancy');

const router = express.Router();
// Chức năng 7 (trang SSR): /admin/reports
router.get('/admin/reports', requireRole('admin'), validate(reportQuerySchema, 'query'), async (req, res) => {
  const q = req.valid.query;
  const [overview, revenue, seats, trips] = await Promise.all([
    service.overview(q), revenueReport.revenue(q), occupancy.seats(q), ticketStats.trips({ ...q, page: 1, limit: 10 }),
  ]);
  res.render('admin/reports/dashboard', { layout: 'layouts/admin', title: 'Tổng quan kinh doanh', q, overview, revenue, seats, trips });
});
module.exports = router;
