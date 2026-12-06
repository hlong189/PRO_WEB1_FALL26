const service = require('./seatLayout.service');
const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess } = require('../../../utils/response');

exports.renderPage = asyncHandler(async (req, res) => {
  const layouts = await service.listSeatLayouts();
  res.render('admin/seat-layouts', { layout: 'layouts/admin', title: 'Quản lý sơ đồ ghế', layouts });
});

exports.getAll = asyncHandler(async (req, res) => sendSuccess(res, await service.listSeatLayouts()));
exports.getDetail = asyncHandler(async (req, res) => sendSuccess(res, await service.getSeatLayoutDetail(req.params.id)));
exports.create = asyncHandler(async (req, res) => sendSuccess(res, await service.createSeatLayout(req.body), 'Lưu sơ đồ ghế thành công', 201));
exports.remove = asyncHandler(async (req, res) => {
  await service.deleteSeatLayout(req.params.id);
  return sendSuccess(res, null, 'Đã xóa sơ đồ ghế');
});