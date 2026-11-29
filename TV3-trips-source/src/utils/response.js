'use strict';

function sendSuccess(res, data, message = 'Thành công') {
  return res.json({ success: true, message, data });
}

function sendCreated(res, data, message = 'Tạo thành công') {
  return res.status(201).json({ success: true, message, data });
}

function sendPage(res, items, { page, limit, total }) {
  return res.json({
    success: true,
    message: 'Lấy dữ liệu thành công',
    data: {
      items,
      pagination: { page, limit, total, total_pages: Math.ceil(total / limit) || 1 },
    },
  });
}

function parsePaging(query = {}, defaults = { page: 1, limit: 10 }) {
  const page = Math.max(1, parseInt(query.page, 10) || defaults.page);
  const limit = Math.max(1, Math.min(100, parseInt(query.limit, 10) || defaults.limit));
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

function wrap(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = { sendSuccess, sendCreated, sendPage, parsePaging, wrap };
