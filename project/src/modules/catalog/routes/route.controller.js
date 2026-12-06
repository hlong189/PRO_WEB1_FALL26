const service = require('./route.service');
const stationService = require('../stations/station.service');
const stopService = require('../stops/stop.service');
const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess } = require('../../../utils/response');

exports.renderPage = asyncHandler(async (req, res) => {
  const [routes, stations, stops] = await Promise.all([
    service.listRoutes(),
    stationService.listStations({ status: 'active' }),
    stopService.listStops()
  ]);
  res.render('admin/routes', { layout: 'layouts/admin', title: 'Quản lý tuyến đường', routes, stations, stops });
});

exports.getAll = asyncHandler(async (req, res) => sendSuccess(res, await service.listRoutes()));
exports.create = asyncHandler(async (req, res) => sendSuccess(res, await service.createRoute(req.body), 'Tạo tuyến đường thành công', 201));
exports.update = asyncHandler(async (req, res) => sendSuccess(res, await service.updateRoute(req.params.id, req.body), 'Cập nhật tuyến đường thành công'));
exports.remove = asyncHandler(async (req, res) => {
  await service.deleteRoute(req.params.id);
  return sendSuccess(res, null, 'Đã xóa tuyến đường');
});