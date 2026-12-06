const repo = require('./faq.repository');

const notFound = () => Object.assign(new Error('Không tìm thấy câu hỏi FAQ.'), { status: 404 });

exports.listFaqs = (onlyActive = false) => repo.findAll(onlyActive);
exports.createFaq = (data) => repo.insert(data);
exports.updateFaq = async (id, data) => {
  const updated = await repo.update(id, data);
  if (!updated) throw notFound();
  return updated;
};
exports.deleteFaq = async (id) => {
  const deleted = await repo.remove(id);
  if (!deleted) throw notFound();
};