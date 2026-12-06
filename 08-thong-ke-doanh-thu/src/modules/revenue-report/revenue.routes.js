const express = require('express');
const { adminReportGuard } = require('../reports-common');
const c = require('./revenue.controller');

const router = express.Router();
router.get('/admin/reports/revenue', adminReportGuard, c.revenue);   // Chức năng 8
module.exports = router;
