# Chức năng 12 – Triển khai (Docker Compose, dữ liệu mẫu, kiểm thử tích hợp)

> Đồ án **Bus Ticket Booking System** (PRO_WEB1_FALL26) · Thành viên 5 – Vé điện tử, vận hành, báo cáo và trợ lý ảo

## 1. Mô tả

`docker compose up` chạy cả hệ thống: app + PostgreSQL 16 (healthcheck) + MailHog; entrypoint tự chạy migration và (AUTO_SEED=true) nạp dữ liệu mẫu. Gồm dữ liệu mẫu đủ mọi trạng thái đơn/vé và bộ kiểm thử tích hợp `npm test` (53 kịch bản) cho toàn bộ 11 chức năng.

**Yêu cầu của đề liên quan:**

- A.12 Phối hợp cấu hình Docker Compose và kiểm thử tích hợp toàn hệ thống

## 2. Danh sách file

Đường dẫn tính từ thư mục gốc project — giải nén gói này vào đúng thư mục gốc là các file vào đúng chỗ.

| File | Dòng | Vai trò |
|---|---:|---|
| `.env.example` | 25 |  |
| `Dockerfile` | 11 | Image Node 22 chạy app bằng user không phải root |
| `README.md` | 29 |  |
| `compose.yaml` | 39 | Docker Compose: app + PostgreSQL (healthcheck) + MailHog |
| `database/seeds/01-users.js` | 19 | Dữ liệu mẫu |
| `database/seeds/02-catalog.js` | 45 | Dữ liệu mẫu |
| `database/seeds/03-content.js` | 18 | Dữ liệu mẫu |
| `database/seeds/04-trips.js` | 54 | Dữ liệu mẫu |
| `database/seeds/05-bookings.js` | 73 | Dữ liệu mẫu |
| `database/seeds/index.js` | 30 | Cổng công khai của module (module khác CHỈ import từ file này) |
| `docker-entrypoint.sh` | 14 | Chạy migration (+ seed nếu AUTO_SEED) rồi khởi động app |
| `docs/modules/tickets-checkins-reports-chatbot.md` | 25 |  |
| `tests/e2e.js` | 551 | Bộ kiểm thử tích hợp 53 kịch bản (PostgreSQL thật + SMTP giả) |
| **Tổng** | **933** | |

## 3. API / trang cung cấp

(Không có endpoint riêng.)

## 4. Cơ sở dữ liệu

- (seed nạp dữ liệu cho mọi bảng; chỉ chạy ở dev/demo)

## 5. Phụ thuộc và hàm công khai

**Cần có các gói:** 00; 01–11 (kiểm thử toàn hệ thống cần đủ các gói)

**Hàm / lệnh công khai:**

- `npm run seed`
- `npm test`
- `docker compose up --build`

## 6. Cách ghép vào project

1. Giải nén **00-core-dung-chung** trước (nếu chưa có), sau đó giải nén gói này vào **cùng thư mục gốc** (cho phép ghi đè nếu hỏi).
2. Không cần sửa `src/routes/index.js`: module nào có mặt thì được tự gắn, thiếu thì chỉ in cảnh báo `[routes] Bỏ qua (chưa có module): …`.

## 7. Kiểm thử

Các kịch bản trong `tests/e2e.js` (gói 12) chứng minh chức năng này; kết quả lần chạy gần nhất: **tất cả ĐẠT (53/53 toàn bộ)**.

| Mã | Kịch bản | Kết quả |
|---|---|---|
| H2 | Trang chủ có chat widget; static (bootstrap, chart.js) tự host; header bảo mật helmet | ĐẠT |
| H3 | /api luôn trả JSON kể cả lỗi: 404 route lạ, body JSON hỏng, không lộ stack/SQL | ĐẠT |

Chạy: `npm test` (cần PostgreSQL, đã migrate; **xóa dữ liệu DB dev**).

## 8. Lưu ý

- `npm test` và `npm run seed` XÓA dữ liệu DB — chỉ chạy trên DB dev.
- Docker: đã kiểm chứng `compose.yaml` hợp lệ và `docker-entrypoint.sh` (migrate + seed) chạy thật; CHƯA chạy `docker compose up`/`docker build` vì môi trường kiểm thử không có Docker daemon — hãy chạy một lần trên máy bạn.
- Test riêng cho từng chức năng: xem mục "Kiểm thử" trong README của gói đó (mã A1…H3 trong tests/e2e.js).
