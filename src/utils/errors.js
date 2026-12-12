'use strict';

class AppError extends Error {
  constructor(status, code, message, data = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.data = data.data || data;
    this.errors = data.errors || null;
  }
}

const E = {
  notFound: (msg = 'Không tìm thấy tài nguyên') => new AppError(404, 'NOT_FOUND', msg),
  unauthenticated: (msg = 'Vui lòng đăng nhập') => new AppError(401, 'UNAUTHENTICATED', msg),
  forbidden: (msg = 'Bạn không có quyền thực hiện thao tác này') => new AppError(403, 'FORBIDDEN', msg),
  conflict: (code, msg, extra = {}) => new AppError(409, code, msg, extra),
  validation: (errors) => new AppError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', { errors }),
  unprocessable: (code, msg, extra = {}) => new AppError(422, code, msg, extra),
};

module.exports = { AppError, E };
