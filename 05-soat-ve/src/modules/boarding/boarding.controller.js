const { sendSuccess } = require('../../utils/response');
const { E } = require('../../utils/errors');
const service = require('./boarding.service');

async function requireTripAccess(req, _res, next) {
  const tripId = Number(req.params.id);
  if (!Number.isInteger(tripId) || tripId <= 0) return next(E.notFound());
  await service.assertTripAccess(req.user, tripId);
  req.tripId = tripId;
  next();
}

async function passengers(req, res) {
  return sendSuccess(res, await service.listPassengers(req.tripId), 'Lấy danh sách hành khách thành công');
}
async function checkIns(req, res) {
  return sendSuccess(res, await service.listCheckIns(req.tripId), 'Lấy danh sách check-in thành công');
}

module.exports = { requireTripAccess, passengers, checkIns };
