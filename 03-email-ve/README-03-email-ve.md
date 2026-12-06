# Chức năng 03 – Email vé

> Đồ án **Bus Ticket Booking System** 

## 1. Mô tả

Gửi email xác nhận đặt vé kèm thông tin chuyến và mã QR từng vé (nhúng bằng cid). Gửi SAU COMMIT, KHÔNG bao giờ ném lỗi; mọi email ghi `email_logs` (sent/failed). Có API gửi lại, giới hạn 3 lần/giờ/đơn.

**Yêu cầu của đề liên quan:**

- Email xác nhận đặt vé và thông tin chuyến đi (A.3)
- API gửi email xác nhận (C)

## 2. Danh sách file

Đường dẫn tính từ thư mục gốc project — giải nén gói này vào đúng thư mục gốc là các file vào đúng chỗ.

| File | Dòng | Vai trò |
|---|---:|---|
| `database/migrations/1764200000007_email-logs.js` | 22 | Migration tạo/xóa bảng (có up và down) |
| `src/modules/ticket-email/index.js` | 7 | Cổng công khai của module (module khác CHỈ import từ file này) |
| `src/modules/ticket-email/ticket-email.controller.js` | 9 | Nhận request, gọi service, trả response chuẩn |
| `src/modules/ticket-email/ticket-email.routes.js` | 16 | Khai báo route + middleware phân quyền |
| `src/modules/ticket-email/ticket-email.service.js` | 47 | Nghiệp vụ |
| `src/services/mailer.js` | 50 | Mailer dùng chung: gửi SMTP, không ném lỗi, ghi email_logs |
| `src/views/emails/tickets/ticket-confirmation.ejs` | 44 | Mẫu email HTML (style inline) kèm ảnh QR từng vé |
| **Tổng** | **195** | |

## 3. API / trang cung cấp

| Method | Đường dẫn | Ai gọi được | Mô tả |
|---|---|---|---|
| POST | `/api/v1/bookings/:booking_code/resend-tickets` | Chủ đơn, admin | Gửi lại email vé (429 sau 3 lần/giờ) |

## 4. Cơ sở dữ liệu

- email_logs (to_email, email_type, status sent/failed, error_message, booking_id)

## 5. Phụ thuộc và hàm công khai

**Cần có các gói:** 00; 01 (đọc vé của đơn); 02 (ảnh QR PNG)

**Hàm / lệnh công khai:**

- `sendTicketsEmail(bookingId) → {ok, error?}  — gọi SAU COMMIT (TV4), không ném lỗi`
- `resendTickets(bookingCode)`

## 6. Cách ghép vào project

1. Giải nén **00-core-dung-chung** trước (nếu chưa có), sau đó giải nén gói này vào **cùng thư mục gốc** (cho phép ghi đè nếu hỏi).
2. Không cần sửa `src/routes/index.js`: module nào có mặt thì được tự gắn, thiếu thì chỉ in cảnh báo `[routes] Bỏ qua (chưa có module): …`.
3. Chạy migration: `npm run migrate:up` (gói này thêm: `1764200000007_email-logs.js`).

## 7. Kiểm thử

Các kịch bản trong `tests/e2e.js` (gói 12) chứng minh chức năng này; kết quả lần chạy gần nhất: **tất cả ĐẠT (53/53 toàn bộ)**.

| Mã | Kịch bản | Kết quả |
|---|---|---|
| A4 | Email vé: gửi sau COMMIT, có 2 QR nhúng (cid), ghi email_logs = sent | ĐẠT |
| C3 | Gửi lại email vé: tối đa 3 lần/giờ/đơn, lần 4 -> 429 + Retry-After | ĐẠT |
| C4 | SMTP sập: resend trả lỗi gọn, ghi email_logs = failed, dữ liệu vé không bị ảnh hưởng | ĐẠT |

Chạy: `npm test` (cần PostgreSQL, đã migrate; **xóa dữ liệu DB dev**).

## 8. Lưu ý

- Biến môi trường: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, MAIL_FROM (dev: MailHog localhost:1025).
- Chỉ gửi email khi `issueTicketsForBooking` thực sự tạo vé mới (tránh gửi trùng khi thanh toán bị gọi lặp).
