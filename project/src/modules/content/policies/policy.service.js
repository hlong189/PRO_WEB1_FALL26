const repo = require('./policy.repository');

const VALID_TYPES = ['booking', 'change', 'cancel', 'general'];

exports.listPolicies = () => repo.findAll();

exports.upsertPolicy = (type, data) => {
  const normalized = type.toLowerCase();
  if (!VALID_TYPES.includes(normalized)) {
    throw Object.assign(new Error('Loại chính sách chỉ nhận: booking, change, cancel, general.'), { status: 400 });
  }
  return repo.upsert(normalized, data);
};