# Chức năng 06 – Check-in

> Đồ án **Bus Ticket Booking System** (PRO_WEB1_FALL26) · Thành viên 5 – Vé điện tử, vận hành, báo cáo và trợ lý ảo

## 1. Mô tả

Xác nhận hành khách lên xe bằng mã vé hoặc QR. Thứ tự: quyền chuyến → chữ ký QR → vé tồn tại → đúng chuyến → chuyến `active` & đúng khung giờ (≥ giờ đi − 2h) → trạng thái vé → UPDATE nguyên tử `valid → checked_in` + INSERT check_ins. Một vé chỉ check-in MỘT lần (409 nếu đã dùng).

**Yêu cầu của đề liên quan:**

- #4 Một vé chỉ check-in một lần, báo "đã check-in"
- #5 Chỉ staff được phân công

## 2. Danh sách file

Đường dẫn tính từ thư mục gốc project — giải nén gói này vào đúng thư mục gốc là các file vào đúng chỗ.

| File | Dòng | Vai trò |
|---|---:|---|
| `database/migrations/1764200000006_check-ins.js` | 18 | Migration tạo/xóa bảng (có up và down) |
| `src/modules/checkins/checkins.controller.js` | 12 | Nhận request, gọi service, trả response chuẩn |
| `src/modules/checkins/checkins.repository.js` | 35 | Câu SQL (tham số hóa) |
| `src/modules/checkins/checkins.routes.js` | 14 | Khai báo route + middleware phân quyền |
| `src/modules/checkins/checkins.service.js` | 90 | Nghiệp vụ |
| `src/modules/checkins/checkins.validation.js` | 15 | Joi kiểm tra dữ liệu vào |
| `src/modules/checkins/index.js` | 1 | Cổng công khai của module (module khác CHỈ import từ file này) |
| **Tổng** | **185** | |

## 3. API / trang cung cấp

| Method | Đường dẫn | Ai gọi được | Mô tả |
|---|---|---|---|
| POST | `/api/v1/check-ins` | Staff được phân công, admin | Check-in bằng ticket_code hoặc qr_payload (201) |
| GET | `/api/v1/check-ins/:id` | Staff được phân công, admin | Chi tiết một lượt check-in |

## 4. Cơ sở dữ liệu

- check_ins (ticket_id UNIQUE, staff_id, checked_in_at)

## 5. Phụ thuộc và hàm công khai

**Cần có các gói:** 00; 01 (tìm vé); 02 (xác minh QR); 05 (assertTripAccess)

**Hàm / lệnh công khai:**

- `checkIn({ tripId, ticketCode, qrPayload, user })`

## 6. Cách ghép vào project

1. Giải nén **00-core-dung-chung** trước (nếu chưa có), sau đó giải nén gói này vào **cùng thư mục gốc** (cho phép ghi đè nếu hỏi).
2. Không cần sửa `src/routes/index.js`: module nào có mặt thì được tự gắn, thiếu thì chỉ in cảnh báo `[routes] Bỏ qua (chưa có module): …`.
3. Chạy migration: `npm run migrate:up` (gói này thêm: `1764200000006_check-ins.js`).

## 7. Kiểm thử

Các kịch bản trong `tests/e2e.js` (gói 12) chứng minh chức năng này; kết quả lần chạy gần nhất: **tất cả ĐẠT (53/53 toàn bộ)**.

| Mã | Kịch bản | Kết quả |
|---|---|---|
| D1 | Chưa đăng nhập -> 401; customer -> 403; không có CSRF token -> 403 | ĐẠT |
| D3 | Dữ liệu sai: định dạng mã vé, thiếu mã, gửi cả hai -> 400 | ĐẠT |
| D4 | QR giả mạo -> 422 QR_INVALID; vé không tồn tại -> 404 | ĐẠT |
| D5 | Vé thuộc chuyến khác -> 422 TICKET_WRONG_TRIP | ĐẠT |
| D6 | Chưa tới khung giờ check-in (chuyến ngày mai) -> 422 CHECKIN_NOT_OPEN | ĐẠT |
| D7 | Chuyến đã hoàn thành -> 422 CHECKIN_NOT_OPEN | ĐẠT |
| D8 | Vé đã hủy -> 422 TICKET_CANCELLED | ĐẠT |
| D9 | Check-in thành công bằng mã vé -> 201, ghi bảng check_ins | ĐẠT |
| D10 | Check-in lần hai cùng vé -> 409 TICKET_ALREADY_CHECKED_IN | ĐẠT |
| D11 | Check-in bằng QR hợp lệ (admin được check-in mọi chuyến) -> 201 | ĐẠT |
| D12 | Hai nhân viên quét CÙNG một vé cùng lúc: đúng 1 thành công, 1 bị 409; DB chỉ 1 bản ghi | ĐẠT |

Chạy: `npm test` (cần PostgreSQL, đã migrate; **xóa dữ liệu DB dev**).

## 8. Lưu ý

- Hai nhân viên quét cùng một vé cùng lúc: đúng 1 thành công, 1 nhận 409 (test D12).
- Mã lỗi mới đề xuất: `QR_INVALID` (422) — cần thêm vào API.md.
- Khung giờ mở check-in cấu hình bằng `CHECKIN_OPEN_HOURS_BEFORE` (mặc định 2).
