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
    const t = /table "([^"]+)"/.exec(err.detail || '') || /on table "([^"]+)"/.exec(err.message || '');
    const TBL = { trips: 'chuyến xe', routes: 'tuyến đường', bookings: 'đơn đặt vé', booking_items: 'đơn đặt vé', buses: 'xe', stations: 'bến xe', stops: 'điểm đón/trả', route_stops: 'tuyến đường', trip_stops: 'chuyến xe', seat_layouts: 'sơ đồ ghế', trip_seats: 'chuyến xe' };
    message = `Không thể xóa hoặc thay đổi vì đang được ${t ? (TBL[t[1]] || t[1]) : 'chuyến xe, tuyến đường hoặc đơn đặt vé'} sử dụng. Hãy xóa/gỡ các dữ liệu liên quan trước, hoặc chuyển trạng thái sang ngừng hoạt động.`;
  } else if (err.code === '23505') {
    status = 409;
    const LABELS = { license_plate: 'Biển số xe', code: 'Mã', trip_code: 'Mã chuyến', slug: 'Đường dẫn (slug)', email: 'Email', phone: 'Số điện thoại', name: 'Tên', booking_code: 'Mã đặt chỗ', ticket_code: 'Mã vé', seat_code: 'Mã ghế', seat_number: 'Số ghế' };
    const m = /\(([^)]+)\)=\(([^)]*)\)/.exec(err.detail || '');
    if (m) {
      const col = m[1].split(',').pop().trim().replace(/^lower\((.*)\)$/, '$1');
      message = `${LABELS[col] || col} "${m[2].split(',').pop().trim()}" đã tồn tại. Hãy tìm bản ghi cũ trong danh sách (dùng ô tìm kiếm phía trên bảng) và sửa hoặc xóa nó, hoặc dùng giá trị khác.`;
    } else {
      message = 'Dữ liệu bị trùng lặp (mã định danh, biển số xe hoặc mã khuyến mãi đã tồn tại).';
    }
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
