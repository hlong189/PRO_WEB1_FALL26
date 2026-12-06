const service = require('./faq.service');
const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess } = require('../../../utils/response');

exports.renderStaticPage = asyncHandler(async (req, res) => {
  const faqs = await service.listFaqs(true);
  res.render('content/faqs', { layout: 'layouts/static', title: 'Câu hỏi thường gặp', faqs });
});

exports.renderAdminPage = asyncHandler(async (req, res) => {
  const faqs = await service.listFaqs(false);
  res.render('admin/faqs', { layout: 'layouts/admin', title: 'Quản lý FAQ', faqs });
});

exports.getAll = asyncHandler(async (req, res) => sendSuccess(res, await service.listFaqs(false)));
exports.create = asyncHandler(async (req, res) => sendSuccess(res, await service.createFaq(req.body), 'Thêm FAQ thành công', 201));
exports.update = asyncHandler(async (req, res) => sendSuccess(res, await service.updateFaq(req.params.id, req.body), 'Cập nhật FAQ thành công'));
exports.remove = asyncHandler(async (req, res) => {
  await service.deleteFaq(req.params.id);
  return sendSuccess(res, null, 'Đã xóa FAQ');
});