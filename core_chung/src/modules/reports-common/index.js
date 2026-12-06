/* Dùng chung cho 4 chức năng báo cáo: dashboard, doanh thu, thống kê vé, tỷ lệ lấp đầy */
const express = require('express');
const { requireRole } = require('../../middlewares/auth');
const { validate } = require('../../middlewares/validate');
const { reportQuerySchema } = require('./reports.validation');
const helpers = require('./reports.helpers');

module.exports = {
  ...helpers,
  reportQuerySchema,
  // chỉ admin + kiểm tra tham số from/to/route_id/group_by/page/limit
  adminReportGuard: [requireRole('admin'), validate(reportQuerySchema, 'query')],
};
