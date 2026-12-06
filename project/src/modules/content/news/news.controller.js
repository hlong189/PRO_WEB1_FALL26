const service = require('./news.service');
const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess } = require('../../../utils/response');

exports.renderAdminPage = asyncHandler(async (req, res) => {
  const newsList = await service.listNews(false);
  res.render('admin/news', { layout: 'layouts/admin', title: 'Quản lý tin tức', newsList });
});

exports.getAll = asyncHandler(async (req, res) => sendSuccess(res, await service.listNews(false)));
exports.create = asyncHandler(async (req, res) => sendSuccess(res, await service.createNews(req.body), 'Đăng bài viết thành công', 201));
exports.update = asyncHandler(async (req, res) => sendSuccess(res, await service.updateNews(req.params.id, req.body), 'Cập nhật bài viết thành công'));
exports.remove = asyncHandler(async (req, res) => {
  await service.deleteNews(req.params.id);
  return sendSuccess(res, null, 'Đã xóa bài viết');
});