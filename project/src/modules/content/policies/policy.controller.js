const service = require('./policy.service');
const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess } = require('../../../utils/response');

exports.renderStaticPage = asyncHandler(async (req, res) => {
  const policies = await service.listPolicies();
  res.render('content/policies', { layout: 'layouts/static', title: 'Chính sách hệ thống', policies });
});

exports.renderAdminPage = asyncHandler(async (req, res) => {
  const policies = await service.listPolicies();
  res.render('admin/policies', { layout: 'layouts/admin', title: 'Quản lý chính sách', policies });
});

exports.getAll = asyncHandler(async (req, res) => sendSuccess(res, await service.listPolicies()));
exports.upsert = asyncHandler(async (req, res) => sendSuccess(res, await service.upsertPolicy(req.params.type, req.body), 'Cập nhật chính sách thành công'));