const express = require('express');
const { adminReportGuard } = require('../reports-common');
const c = require('./ticket-stats.controller');

const router = express.Router();
router.get('/admin/reports/bookings', adminReportGuard, c.bookings);   // Chức năng 9: đơn/vé theo trạng thái & thời gian
router.get('/admin/reports/trips', adminReportGuard, c.trips);         // Chức năng 9: vé đã bán / còn trống từng chuyến
module.exports = router;
