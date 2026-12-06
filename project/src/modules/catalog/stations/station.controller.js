const service = require('./station.service');
const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess } = require('../../../utils/response');

exports.suggestLocations = asyncHandler(async (req, res) => {
  const data = await service.suggestLocations(req.query.q || '');
  return sendSuccess(res, data);
});

exports.renderPage = asyncHandler(async (req, res) => {
  const stations = await service.listStations({ search: req.query.search });
  res.render('admin/stations', { layout: 'layouts/admin', title: 'Quản lý bến xe', stations });
});

exports.getAll = asyncHandler(async (req, res) => sendSuccess(res, await service.listStations(req.query)));
exports.create = asyncHandler(async (req, res) => sendSuccess(res, await service.createStation(req.body), 'Thêm bến xe thành công', 201));
exports.update = asyncHandler(async (req, res) => sendSuccess(res, await service.updateStation(req.params.id, req.body), 'Cập nhật bến xe thành công'));
exports.remove = asyncHandler(async (req, res) => {
  await service.deleteStation(req.params.id);
  return sendSuccess(res, null, 'Đã xóa bến xe');
});