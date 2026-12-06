/* Gắn router của từng module vào app (DESIGN 3). API JSON ở /api/v1, trang SSR ở gốc. */
const express = require('express');
const { requireRole } = require('../middlewares/auth');
const { sendSuccess } = require('../utils/response');
const { exposeCsrfToken } = require('../middlewares/csrf');
const trips = require('../modules/trips');

const api = express.Router();
api.get('/csrf-token', exposeCsrfToken, (req, res) => sendSuccess(res, { csrf_token: res.locals.csrfToken }, 'OK'));
api.use(require('../modules/auth/auth.routes'));                    // TV1
api.use(require('../modules/bookings/bookings.routes'));            // TV4
api.get('/staff/trips', requireRole('staff', 'admin'), async (req, res) =>   // TV3 (bản tối thiểu)
  sendSuccess(res, { items: await trips.listStaffTrips(req.user) }, 'OK'));
// ---- TV5: mỗi chức năng một module (xem README-*.md của từng gói) ----
// Module nào CÓ mặt thì được gắn, thiếu thì chỉ cảnh báo: nhờ vậy ghép/bỏ từng gói chức năng không làm sập app.
// Lỗi khác (ví dụ module có mặt nhưng thiếu phụ thuộc) vẫn ném ra để thấy ngay.
function mount(router, rel) {
  try {
    router.use(require(`../modules/${rel}`));
  } catch (err) {
    if (err.code === 'MODULE_NOT_FOUND' && String(err.message).split('\n')[0].includes(`modules/${rel}`)) {
      console.warn(`[routes] Bỏ qua (chưa có module): ${rel}`);
      return;
    }
    throw err;
  }
}
const API_MODULES = [
  'tickets/tickets.routes',                 // 1  Vé điện tử
  'ticket-qr/ticket-qr.routes',             // 2  Mã vé / QR
  'ticket-email/ticket-email.routes',       // 3  Email vé
  'booking-admin/booking-admin.routes',     // 4  Quản lý đặt chỗ
  'boarding/boarding.routes',               // 5  Soát vé
  'checkins/checkins.routes',               // 6  Check-in
  'dashboard/dashboard.routes',             // 7  Dashboard
  'revenue-report/revenue.routes',          // 8  Thống kê doanh thu
  'ticket-stats/ticket-stats.routes',       // 9  Thống kê vé
  'occupancy/occupancy.routes',             // 10 Tỷ lệ lấp đầy
  'chatbot/chatbot.routes',                 // 11 Trợ lý ảo
];
API_MODULES.forEach((rel) => mount(api, rel));

const pages = express.Router();
pages.get('/', (req, res) => res.render('home', { layout: 'layouts/main', title: 'Trang chủ' }));
pages.get('/login', (req, res) => res.render('auth/login', { layout: 'layouts/auth', title: 'Đăng nhập' }));
['boarding/boarding.pages',              // 5  trang soát vé của nhân viên
  'dashboard/dashboard.pages',            // 7  trang dashboard
  'booking-admin/booking-admin.pages',    // 4  trang quản lý đặt chỗ
].forEach((rel) => mount(pages, rel));

module.exports = { api, pages };
