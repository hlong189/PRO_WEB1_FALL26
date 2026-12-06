const Joi = require('joi');
const { todayVN, addDays } = require('../../utils/datetime');

const isoDate = Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).custom((v, helpers) => {
  const d = new Date(`${v}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) return helpers.error('date.invalid');
  return v;
}).messages({
  'string.pattern.base': 'Ngày phải theo định dạng YYYY-MM-DD',
  'date.invalid': 'Ngày không tồn tại',
});

/** from/to là ngày theo giờ Việt Nam, mặc định 30 ngày gần nhất; tối đa 366 ngày */
const reportQuerySchema = Joi.object({
  from: isoDate,
  to: isoDate,
  route_id: Joi.number().integer().positive(),
  group_by: Joi.string().valid('day', 'week', 'month', 'year').default('day'),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
}).custom((v, helpers) => {
  const to = v.to || todayVN();
  const from = v.from || addDays(to, -29);
  if (from > to) return helpers.message('Ngày bắt đầu (from) không được sau ngày kết thúc (to)');
  const days = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000;
  if (days > 366) return helpers.message('Khoảng thời gian báo cáo tối đa 366 ngày');
  return { ...v, from, to };
});

module.exports = { reportQuerySchema };
