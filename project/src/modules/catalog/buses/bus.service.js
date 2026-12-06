const repo = require('./bus.repository');

const notFound = () => Object.assign(new Error('Không tìm thấy xe.'), { status: 404 });

exports.listBuses = () => repo.findAll();
exports.getBusById = (id) => repo.findById(id);
exports.createBus = (data) => repo.insert(data);
exports.updateBus = async (id, data) => {
  const updated = await repo.update(id, data);
  if (!updated) throw notFound();
  return updated;
};
exports.deleteBus = async (id) => {
  const deleted = await repo.remove(id);
  if (!deleted) throw notFound();
};