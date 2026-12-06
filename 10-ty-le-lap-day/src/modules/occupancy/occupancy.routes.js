const express = require('express');
const { adminReportGuard } = require('../reports-common');
const c = require('./occupancy.controller');

const router = express.Router();
router.get('/admin/reports/seats', adminReportGuard, c.seats);   // Chức năng 10
module.exports = router;
