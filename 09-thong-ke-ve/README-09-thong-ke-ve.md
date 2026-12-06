# Chức năng 09 – Thống kê vé

> Đồ án **Bus Ticket Booking System** (PRO_WEB1_FALL26) · Thành viên 5 – Vé điện tử, vận hành, báo cáo và trợ lý ảo

## 1. Mô tả

Số vé đã bán (valid + checked_in), đã check-in, đã hủy; số đơn theo trạng thái và theo thời gian; và hiệu suất từng chuyến gồm số vé bán, ghế còn trống, check-in, doanh thu (có phân trang). Vé hủy không được tính là vé đã bán.

**Yêu cầu của đề liên quan:**

- A.9 Thống kê số vé đã bán và số vé còn trống

## 2. Danh sách file

Đường dẫn tính từ thư mục gốc project — giải nén gói này vào đúng thư mục gốc là các file vào đúng chỗ.

| File | Dòng | Vai trò |
|---|---:|---|
| `src/modules/ticket-stats/index.js` | 2 | Cổng công khai của module (module khác CHỈ import từ file này) |
| `src/modules/ticket-stats/ticket-stats.controller.js` | 5 | Nhận request, gọi service, trả response chuẩn |
| `src/modules/ticket-stats/ticket-stats.repository.js` | 79 | Câu SQL (tham số hóa) |
| `src/modules/ticket-stats/ticket-stats.routes.js` | 8 | Khai báo route + middleware phân quyền |
| `src/modules/ticket-stats/ticket-stats.service.js` | 36 | Nghiệp vụ |
| **Tổng** | **130** | |

## 3. API / trang cung cấp

| Method | Đường dẫn | Ai gọi được | Mô tả |
|---|---|---|---|
| GET | `/api/v1/admin/reports/bookings` | Admin | Đơn theo trạng thái + chuỗi thời gian |
| GET | `/api/v1/admin/reports/trips` | Admin | Từng chuyến: vé bán, còn trống, check-in, doanh thu |

## 4. Cơ sở dữ liệu

- (chỉ đọc tickets, bookings, trip_seats, payments)

## 5. Phụ thuộc và hàm công khai

**Cần có các gói:** 00 (gồm reports-common)

**Hàm / lệnh công khai:**

- `getTicketCounts(q)`
- `getBookingStatusCounts(q)`
- `bookings(q)`
- `trips(q)`

## 6. Cách ghép vào project

1. Giải nén **00-core-dung-chung** trước (nếu chưa có), sau đó giải nén gói này vào **cùng thư mục gốc** (cho phép ghi đè nếu hỏi).
2. Không cần sửa `src/routes/index.js`: module nào có mặt thì được tự gắn, thiếu thì chỉ in cảnh báo `[routes] Bỏ qua (chưa có module): …`.

## 7. Kiểm thử

Các kịch bản trong `tests/e2e.js` (gói 12) chứng minh chức năng này; kết quả lần chạy gần nhất: **tất cả ĐẠT (53/53 toàn bộ)**.

| Mã | Kịch bản | Kết quả |
|---|---|---|
| F6 | Vé đã bán / còn trống: vé hủy không tính là đã bán | ĐẠT |
| F9 | Báo cáo theo đơn đặt vé và theo tuyến | ĐẠT |

Chạy: `npm test` (cần PostgreSQL, đã migrate; **xóa dữ liệu DB dev**).

## 8. Lưu ý

- Trường `available_seats` (ghế còn trống, chỉ chuyến đang `active`) là phần bổ sung khi tách để phủ đúng "số vé còn trống" của đề.
