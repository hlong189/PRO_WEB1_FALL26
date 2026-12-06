const service = require('./promotion.service');
const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess } = require('../../../utils/response');

exports.renderAdminPage = asyncHandler(async (req, res) => {
  const promotions = await service.listPromotions();
  res.render('admin/promotions', { layout: 'layouts/admin', title: 'Quản lý khuyến mãi', promotions });
});

exports.getAll = asyncHandler(async (req, res) => sendSuccess(res, await service.listPromotions()));
exports.create = asyncHandler(async (req, res) => sendSuccess(res, await service.createPromotion(req.body), 'Tạo mã khuyến mãi thành công', 201));
exports.update = asyncHandler(async (req, res) => sendSuccess(res, await service.updatePromotion(req.params.id, req.body), 'Cập nhật khuyến mãi thành công'));
exports.remove = asyncHandler(async (req, res) => {
  await service.deletePromotion(req.params.id);
  return sendSuccess(res, null, 'Đã xóa khuyến mãi');
});