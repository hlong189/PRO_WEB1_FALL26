const repo = require('./news.repository');
const slugify = require('../../../utils/slugify');

const notFound = () => Object.assign(new Error('Không tìm thấy bài viết.'), { status: 404 });

exports.listNews = (onlyPublished = false) => repo.findAll(onlyPublished);
exports.createNews = (data) => {
  const slug = data.slug ? slugify(data.slug) : `${slugify(data.title)}-${Date.now()}`;
  return repo.insert({ ...data, slug });
};
exports.updateNews = async (id, data) => {
  const slug = slugify(data.slug || data.title);
  const updated = await repo.update(id, { ...data, slug });
  if (!updated) throw notFound();
  return updated;
};
exports.deleteNews = async (id) => {
  const deleted = await repo.remove(id);
  if (!deleted) throw notFound();
};