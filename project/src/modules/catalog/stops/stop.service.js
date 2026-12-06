const repo = require('./stop.repository');

const notFound = () => Object.assign(new Error('Không tìm thấy điểm đón/trả.'), { status: 404 });

exports.listStops = (filter) => repo.findAll(filter);
exports.createStop = (data) => repo.insert(data);
exports.updateStop = async (id, data) => {
  const updated = await repo.update(id, data);
  if (!updated) throw notFound();
  return updated;
};
exports.deleteStop = async (id) => {
  const deleted = await repo.remove(id);
  if (!deleted) throw notFound();
};