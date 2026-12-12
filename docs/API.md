# API chính (`/api/v1`)
Mọi yêu cầu thay đổi dữ liệu cần header `X-CSRF-Token` (lấy từ `GET /api/v1/csrf-token`). Phản hồi: `{ success, message?, data? }`.

| Nhóm | Endpoint |
|---|---|
| Auth | `POST /auth/register`, `GET /auth/verify-email/:token`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/forgot-password`, `POST /auth/reset-password` |
| Users | `PATCH /auth/profile`, `POST /auth/change-password`, `GET /admin/users`, `PATCH /admin/users/:id/status` |
| Chuyến | `GET /trips`, `GET /trips/:id`, `GET /trips/:id/seats`, gợi ý địa điểm, `/admin/trips...` (CRUD + chuyển trạng thái) |
| Đặt chỗ | `POST /trips/:id/seats/hold`, `POST /seats/release`, `POST /bookings/quote`, `POST /bookings`, `POST /bookings/lookup`, `GET /bookings/:code`, `PATCH /bookings/:code/cancel`, `GET /bookings` |
| Thanh toán | `POST /payments/simulate` |
| Vé / soát vé | `GET /tickets/:code`, `GET /tickets/:code/qr`, `POST /checkins/scan` (staff/admin) |
| Báo cáo (admin) | `GET /admin/reports/{summary,revenue,revenue-by-route,tickets,occupancy}` |
| Chatbot | `POST /chatbot/message` |
| Danh mục / nội dung (admin) | `/admin/stations`, `/admin/stops`, `/admin/routes`, `/admin/buses`, `/admin/seat-layouts`, `/admin/news`, `/admin/faqs`, `/admin/policies`, `/admin/promotions` |
