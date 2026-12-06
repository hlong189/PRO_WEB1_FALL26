# Chức năng 04 – Quản lý đặt chỗ

> Đồ án **Bus Ticket Booking System** (PRO_WEB1_FALL26) · Thành viên 5 – Vé điện tử, vận hành, báo cáo và trợ lý ảo

## 1. Mô tả

Admin xem danh sách đơn (lọc theo trạng thái/chuyến/ngày, tìm theo mã/email/SĐT, phân trang), xem chi tiết hành khách – vé – thanh toán và hủy đơn trong một transaction (tự tính hoàn tiền theo `cancellation_rules`, trả ghế, hủy vé, ghi payment refunded).

**Yêu cầu của đề liên quan:**

- A.4 Admin xem danh sách đơn và chi tiết hành khách
- #6 Xử lý hủy vé và hoàn tiền

## 2. Danh sách file

Đường dẫn tính từ thư mục gốc project — giải nén gói này vào đúng thư mục gốc là các file vào đúng chỗ.

| File | Dòng | Vai trò |
|---|---:|---|
| `src/modules/booking-admin/booking-admin.controller.js` | 9 | Nhận request, gọi service, trả response chuẩn |
| `src/modules/booking-admin/booking-admin.pages.js` | 18 | Route trang SSR |
| `src/modules/booking-admin/booking-admin.repository.js` | 57 | Câu SQL (tham số hóa) |
| `src/modules/booking-admin/booking-admin.routes.js` | 15 | Khai báo route + middleware phân quyền |
| `src/modules/booking-admin/booking-admin.service.js` | 101 | Nghiệp vụ |
| `src/modules/booking-admin/booking-admin.validation.js` | 27 | Joi kiểm tra dữ liệu vào |
| `src/modules/booking-admin/index.js` | 1 | Cổng công khai của module (module khác CHỈ import từ file này) |
| `src/public/js/admin-booking.js` | 19 | JS nút hủy đơn (PATCH …/cancel) |
| `src/views/admin/bookings/detail.ejs` | 40 | View EJS |
| `src/views/admin/bookings/index.ejs` | 37 | View EJS |
| **Tổng** | **324** | |

## 3. API / trang cung cấp

| Method | Đường dẫn | Ai gọi được | Mô tả |
|---|---|---|---|
| GET | `/api/v1/admin/bookings` | Admin | Danh sách đơn (lọc, tìm, sắp xếp, phân trang) |
| GET | `/api/v1/admin/bookings/:booking_code` | Admin | Chi tiết đơn |
| PATCH | `/api/v1/admin/bookings/:booking_code/cancel` | Admin | Hủy đơn + hoàn tiền |
| GET | `/admin/bookings, /admin/bookings/:booking_code` | Admin | Trang SSR |

## 4. Cơ sở dữ liệu

- (dùng bookings, booking_items, payments, trip_seats, tickets — không có bảng riêng)

## 5. Phụ thuộc và hàm công khai

**Cần có các gói:** 00 (catalog.getRefundPercent)

**Hàm / lệnh công khai:**

- `list(filters), detail(code), cancel(code, body, admin)`

## 6. Cách ghép vào project

1. Giải nén **00-core-dung-chung** trước (nếu chưa có), sau đó giải nén gói này vào **cùng thư mục gốc** (cho phép ghi đè nếu hỏi).
2. Không cần sửa `src/routes/index.js`: module nào có mặt thì được tự gắn, thiếu thì chỉ in cảnh báo `[routes] Bỏ qua (chưa có module): …`.

## 7. Kiểm thử

Các kịch bản trong `tests/e2e.js` (gói 12) chứng minh chức năng này; kết quả lần chạy gần nhất: **tất cả ĐẠT (53/53 toàn bộ)**.

| Mã | Kịch bản | Kết quả |
|---|---|---|
| E1 | Chỉ admin: staff/customer -> 403; danh sách có phân trang + lọc | ĐẠT |
| E2 | Chi tiết đơn: hành khách, vé, thanh toán; mã sai định dạng -> 400, không tồn tại -> 404 | ĐẠT |
| E3 | Hủy đơn đã xác nhận: hoàn tiền theo cancellation_rules, trả ghế, vé -> cancelled | ĐẠT |
| E4 | Hủy lần hai -> 422 CANCEL_NOT_ALLOWED; đơn có vé đã check-in -> 422 | ĐẠT |
| E5 | Hủy đơn pending: ghế được giải phóng, payment pending -> failed | ĐẠT |

Chạy: `npm test` (cần PostgreSQL, đã migrate; **xóa dữ liệu DB dev**).

## 8. Lưu ý

- Không hủy được: đơn đã hủy/hết hạn, chuyến đã departed/completed, hoặc có vé đã check-in.
- Nếu % hoàn = 0 thì payment giữ `success` (nhà xe giữ tiền) nên doanh thu vẫn đúng.
- Thư mục `booking-admin` do TV5 thêm — cần báo nhóm đồng ý (DESIGN mục 14).
