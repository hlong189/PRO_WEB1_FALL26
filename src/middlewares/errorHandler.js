const { sendError } = require('../utils/response');

function notFoundHandler(req, _res, next) {
  const error = new Error(`Không tìm thấy đường dẫn ${req.originalUrl}`);
  error.status = 404;
  error.code = 'NOT_FOUND';
  next(error);
}

function errorHandler(err, req, res, next) {
  console.error('[Error]:', err);

  let status = err.status || 500;
  let message = status >= 500 ? 'Lỗi máy chủ nội bộ. Vui lòng thử lại sau.' : (err.message || 'Đã xảy ra lỗi');

  if (err.code === '23503') {
    status = 409;
    message = 'Không thể xóa hoặc thay đổi dữ liệu vì đang được chuyến xe, tuyến đường hoặc đơn đặt vé sử dụng.';
  } else if (err.code === '23505') {
    status = 409;
    message = 'Dữ liệu bị trùng lặp (mã định danh, biển số xe hoặc mã khuyến mãi đã tồn tại).';
  } else if (err.code === '23514') {
    status = 422;
    message = 'Dữ liệu vi phạm điều kiện ràng buộc nghiệp vụ.';
  }

  if (req.originalUrl.startsWith('/api') || req.xhr || req.headers.accept?.includes('application/json')) {
    return sendError(res, status, err.code || 'REQUEST_FAILED', message, err.errors);
  }

  if (req.flash && status < 500 && req.method !== 'GET' && req.method !== 'HEAD') {
    req.flash('error', message);
    return res.redirect(req.get('Referrer') || '/admin');
  }

  return res.status(status).render(`errors/${status === 403 || status === 404 ? status : 500}`, { title: 'Thông báo lỗi', message });
}

module.exports = { notFoundHandler, errorHandler };
