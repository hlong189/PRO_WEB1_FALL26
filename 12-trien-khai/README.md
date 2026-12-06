# Bus Ticket Booking System

## Chạy bằng Docker Compose (khuyến nghị)
```bash
cp .env.example .env        # sửa DB_PASSWORD, SESSION_SECRET, CSRF_SECRET, TICKET_QR_SECRET
docker compose up --build
```
- Web: http://localhost:3000 · Xem email (MailHog): http://localhost:8025
- App tự chạy migration; `AUTO_SEED=true` thì tự nạp dữ liệu mẫu.

## Chạy trực tiếp
```bash
npm install
cp .env.example .env        # DB_HOST=localhost, SMTP_PORT=1025
npm run migrate:up
npm run seed
npm start
npm test                    # kiểm thử tích hợp (cần PostgreSQL đang chạy)
```

## Tài khoản demo (mật khẩu: Password123) – chỉ dùng cho demo
| Vai trò | Email |
|---|---|
| admin | admin@bus.test |
| staff (được phân công tuyến 1 + chuyến sắp chạy) | staff1@bus.test |
| staff (được phân công tuyến 2) | staff2@bus.test |
| customer | customer1@bus.test |

Mã đặt chỗ mẫu để thử: `K7M2QX9P` (customer1@bus.test), `HX4T8NWB` (guest@example.com).
