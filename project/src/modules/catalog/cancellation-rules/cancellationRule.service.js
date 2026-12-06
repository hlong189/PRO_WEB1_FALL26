const repo = require('./cancellationRule.repository');

const notFound = () => Object.assign(new Error('Không tìm thấy quy tắc hủy vé.'), { status: 404 });

exports.listRules = () => repo.findAll(false);
exports.createRule = (data) => repo.insert(data);
exports.updateRule = async (id, data) => {
  const updated = await repo.update(id, data);
  if (!updated) throw notFound();
  return updated;
};
exports.deleteRule = async (id) => {
  const deleted = await repo.remove(id);
  if (!deleted) throw notFound();
};

// Hàm dùng chung cho TV4 (bookings) tính % hoàn tiền theo Mục 7.8
exports.calculateRefundPercent = async (departureTime) => {
  const rules = await repo.findAll(true);
  const diffHours = (new Date(departureTime).getTime() - Date.now()) / (1000 * 60 * 60);
  if (diffHours <= 0) return 0;

  for (const rule of rules) {
    if (diffHours >= rule.min_hours_before_departure) {
      return rule.refund_percent;
    }
  }
  return 0;
};