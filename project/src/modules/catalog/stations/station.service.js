const repo = require('./station.repository');

const notFound = () => Object.assign(new Error('Không tìm thấy bến xe.'), { status: 404 });

exports.listStations = (filter) => repo.findAll(filter);
exports.suggestLocations = (q) => (!q || !q.trim() ? [] : repo.suggest(q));
exports.createStation = (data) => repo.insert(data);
exports.updateStation = async (id, data) => {
  const updated = await repo.update(id, data);
  if (!updated) throw notFound();
  return updated;
};
exports.deleteStation = async (id) => {
  const deleted = await repo.remove(id);
  if (!deleted) throw notFound();
};