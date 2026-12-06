const service = require('./bus.service');
const seatLayoutService = require('../seat-layouts/seatLayout.service');
const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess } = require('../../../utils/response');

exports.renderPage = asyncHandler(async (req, res) => {
  const [buses, layouts] = await Promise.all([service.listBuses(), seatLayoutService.listSeatLayouts()]);
  res.render('admin/buses', { layout: 'layouts/admin', title: 'Quản lý xe khách', buses, layouts });
});

exports.getAll = asyncHandler(async (req, res) => sendSuccess(res, await service.listBuses()));
exports.create = asyncHandler(async (req, res) => sendSuccess(res, await service.createBus(req.body), 'Thêm xe thành công', 201));
exports.update = asyncHandler(async (req, res) => sendSuccess(res, await service.updateBus(req.params.id, req.body), 'Cập nhật xe thành công'));
exports.remove = asyncHandler(async (req, res) => {
  await service.deleteBus(req.params.id);
  return sendSuccess(res, null, 'Đã xóa xe');
});