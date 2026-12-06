const express = require('express');
const { adminReportGuard } = require('../reports-common');
const c = require('./dashboard.controller');

const router = express.Router();
router.get('/admin/reports/overview', adminReportGuard, c.overview);   // Chức năng 7 (API JSON)
module.exports = router;
