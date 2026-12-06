# Chức năng 00 – Lõi dùng chung (bắt buộc)

> Đồ án **Bus Ticket Booking System** (PRO_WEB1_FALL26) · Thành viên 5 – Vé điện tử, vận hành, báo cáo và trợ lý ảo

## 1. Mô tả

Khung ứng dụng mà cả 12 chức năng dùng chung: cấu hình, kết nối DB, response/lỗi chuẩn, validate, CSRF, rate limit, session/phân quyền, layout giao diện, design token, phần báo cáo dùng chung (reports-common), 4 migration nền (users → catalog → trips → bookings/payments) và bản tối thiểu của module TV1–TV4 (auth, bookings, catalog, trips) để TV5 chạy độc lập. `src/routes/index.js` tự gắn từng module chức năng nếu thư mục có mặt.

## 2. Danh sách file

Đường dẫn tính từ thư mục gốc project — giải nén gói này vào đúng thư mục gốc là các file vào đúng chỗ.

| File | Dòng | Vai trò |
|---|---:|---|
| `.gitignore` | 5 |  |
| `database/migrations/1764200000000_init-extensions-and-trigger.js` | 16 | Migration tạo/xóa bảng (có up và down) |
| `database/migrations/1764200000001_users.js` | 46 | Migration tạo/xóa bảng (có up và down) |
| `database/migrations/1764200000002_catalog.js` | 83 | Migration tạo/xóa bảng (có up và down) |
| `database/migrations/1764200000003_trips.js` | 45 | Migration tạo/xóa bảng (có up và down) |
| `database/migrations/1764200000004_bookings-payments.js` | 83 | Migration tạo/xóa bảng (có up và down) |
| `package-lock.json` | 2404 |  |
| `package.json` | 43 |  |
| `src/app.js` | 64 |  |
| `src/config/db.js` | 28 |  |
| `src/config/index.js` | 38 | Cổng công khai của module (module khác CHỈ import từ file này) |
| `src/middlewares/auth.js` | 29 |  |
| `src/middlewares/csrf.js` | 19 |  |
| `src/middlewares/errorHandler.js` | 35 |  |
| `src/middlewares/rateLimit.js` | 12 |  |
| `src/middlewares/validate.js` | 24 |  |
| `src/modules/auth/auth.routes.js` | 34 | Khai báo route + middleware phân quyền |
| `src/modules/bookings/bookings.routes.js` | 25 | Khai báo route + middleware phân quyền |
| `src/modules/bookings/index.js` | 32 | Cổng công khai của module (module khác CHỈ import từ file này) |
| `src/modules/catalog/index.js` | 37 | Cổng công khai của module (module khác CHỈ import từ file này) |
| `src/modules/reports-common/index.js` | 13 | Cổng công khai của module (module khác CHỈ import từ file này) |
| `src/modules/reports-common/reports.helpers.js` | 16 | Hàm dùng chung: tỷ lệ lấp đầy, nhãn kỳ, tham số |
| `src/modules/reports-common/reports.sql.js` | 11 | Hằng số SQL dùng chung của báo cáo (mốc thời gian giờ VN) |
| `src/modules/reports-common/reports.validation.js` | 30 | Joi: from/to/route_id/group_by/page/limit |
| `src/modules/trips/index.js` | 65 | Cổng công khai của module (module khác CHỈ import từ file này) |
| `src/public/css/bootstrap-theme.css` | 32 |  |
| `src/public/css/design-tokens.css` | 17 |  |
| `src/public/js/login.js` | 13 |  |
| `src/routes/index.js` | 51 | Cổng công khai của module (module khác CHỈ import từ file này) |
| `src/server.js` | 11 |  |
| `src/utils/datetime.js` | 40 |  |
| `src/utils/errors.js` | 19 |  |
| `src/utils/money.js` | 3 |  |
| `src/utils/response.js` | 11 |  |
| `src/utils/status-labels.js` | 17 |  |
| `src/views/auth/login.ejs` | 8 | View EJS |
| `src/views/errors/403.ejs` | 5 | View EJS |
| `src/views/errors/404.ejs` | 5 | View EJS |
| `src/views/errors/500.ejs` | 5 | View EJS |
| `src/views/home.ejs` | 2 | View EJS |
| `src/views/layouts/admin.ejs` | 19 | View EJS |
| `src/views/layouts/auth.ejs` | 11 | View EJS |
| `src/views/layouts/main.ejs` | 22 | View EJS |
| `src/views/layouts/staff.ejs` | 19 | View EJS |
| **Tổng** | **3547** | |

## 3. API / trang cung cấp

| Method | Đường dẫn | Ai gọi được | Mô tả |
|---|---|---|---|
| GET | `/api/v1/csrf-token` | Mọi người | Lấy CSRF token |
| POST | `/api/v1/auth/login, /logout; GET /auth/me` | Mọi người | Đăng nhập tối thiểu (TV1 sẽ thay) |
| POST | `/api/v1/bookings/lookup` | Mọi người | Tra cứu đơn bằng mã + email/SĐT (TV4 sẽ thay) |

## 4. Cơ sở dữ liệu

- users, email_verifications, password_resets, sessions · stations, stops, routes, route_stops, buses, seats, cancellation_rules, news, promotions, faqs, policies · trips, trip_stops, trip_staff · bookings, trip_seats, booking_items, payments

## 5. Phụ thuộc và hàm công khai

**Cần có các gói:** (không phụ thuộc gói nào)

**Hàm / lệnh công khai:**

- `config, db.withTransaction, utils/*, middlewares/*`
- `modules/{auth,bookings,catalog,trips}: bản tối thiểu giữ nguyên tên hàm để TV1–TV4 thay thế`

## 6. Cách ghép vào project

1. Giải nén **00-core-dung-chung** trước (nếu chưa có), sau đó giải nén gói này vào **cùng thư mục gốc** (cho phép ghi đè nếu hỏi).
2. `src/routes/index.js` tự gắn module nào có mặt, thiếu thì chỉ cảnh báo.
3. Chạy migration: `npm run migrate:up` (gói này thêm: `1764200000000_init-extensions-and-trigger.js`, `1764200000001_users.js`, `1764200000002_catalog.js`, `1764200000003_trips.js`, `1764200000004_bookings-payments.js`).

## 7. Kiểm thử

Gói nền không có kịch bản riêng; toàn bộ 53 kịch bản trong gói 12 đều dựa vào gói này.

## 8. Lưu ý

- Cài: `npm install` → `cp .env.example .env` (lấy từ gói 12) → `npm run migrate:up`.
- `modules/bookings`, `catalog`, `trips`, `auth` chỉ là BẢN TỐI THIỂU: khi merge code thật của TV1–TV4 hãy giữ nguyên tên hàm.
