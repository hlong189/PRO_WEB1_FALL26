const db = require('../../../config/db');
const repo = require('./route.repository');

const notFound = () => Object.assign(new Error('Không tìm thấy tuyến đường.'), { status: 404 });

exports.listRoutes = () => repo.findAll();
exports.getCustomerSelectableStops = (routeId) => repo.findStopsByRouteId(routeId, true);
exports.createRoute = (data) => db.withTransaction((client) => repo.insertWithStops(client, data));
exports.updateRoute = async (id, data) => {
  const updated = await db.withTransaction((client) => repo.updateWithStops(client, id, data));
  if (!updated) throw notFound();
  return updated;
};
exports.deleteRoute = async (id) => {
  const deleted = await repo.remove(id);
  if (!deleted) throw notFound();
};