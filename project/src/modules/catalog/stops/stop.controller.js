const service = require('./stop.service');
const stationService = require('../stations/station.service');
const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess } = require('../../../utils/response');

exports.renderPage = asyncHandler(async (req, res) => {
  const [stops, stations] = await Promise.all([service.listStops(), stationService.listStations({ status: 'active' })]);
  res.render('admin/stops', { layout: 'layouts/admin', title: 'Quản lý điểm đón/trả', stops, stations });
});

exports.getAll = asyncHandler(async (req, res) => sendSuccess(res, await service.listStops({ stationId: req.query.station_id })));
exports.create = asyncHandler(async (req, res) => sendSuccess(res, await service.createStop(req.body), 'Thêm điểm đón/trả thành công', 201));
exports.update = asyncHandler(async (req, res) => sendSuccess(res, await service.updateStop(req.params.id, req.body), 'Cập nhật điểm đón/trả thành công'));
exports.remove = asyncHandler(async (req, res) => {
  await service.deleteStop(req.params.id);
  return sendSuccess(res, null, 'Đã xóa điểm đón/trả');
});