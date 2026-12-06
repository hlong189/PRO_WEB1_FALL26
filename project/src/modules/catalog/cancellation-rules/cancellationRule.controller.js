const service = require('./cancellationRule.service');
const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess } = require('../../../utils/response');

exports.getAll = asyncHandler(async (req, res) => sendSuccess(res, await service.listRules()));
exports.create = asyncHandler(async (req, res) => sendSuccess(res, await service.createRule(req.body), 'Thêm quy tắc hủy vé thành công', 201));
exports.update = asyncHandler(async (req, res) => sendSuccess(res, await service.updateRule(req.params.id, req.body), 'Cập nhật quy tắc hủy vé thành công'));
exports.remove = asyncHandler(async (req, res) => {
  await service.deleteRule(req.params.id);
  return sendSuccess(res, null, 'Đã xóa quy tắc hủy vé');
});