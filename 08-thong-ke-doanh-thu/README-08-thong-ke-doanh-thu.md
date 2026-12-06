# Chức năng 08 – Thống kê doanh thu

> Đồ án **Bus Ticket Booking System** (PRO_WEB1_FALL26) · Thành viên 5 – Vé điện tử, vận hành, báo cáo và trợ lý ảo

## 1. Mô tả

Doanh thu thực = Σ(amount − refunded_amount) của payment `success` và `refunded`, tính theo `paid_at` giờ Việt Nam. Nhóm theo ngày / tuần / tháng / năm (điền 0 cho kỳ trống) và theo tuyến. Payment pending/failed không được tính; hủy có hoàn tiền thì phần hoàn bị trừ.

**Yêu cầu của đề liên quan:**

- A.8 Thống kê doanh thu theo ngày, tháng, năm
- #6 Doanh thu chỉ tính giao dịch thành công, xử lý hủy và hoàn tiền

## 2. Danh sách file

Đường dẫn tính từ thư mục gốc project — giải nén gói này vào đúng thư mục gốc là các file vào đúng chỗ.

| File | Dòng | Vai trò |
|---|---:|---|
| `src/modules/revenue-report/index.js` | 1 | Cổng công khai của module (module khác CHỈ import từ file này) |
| `src/modules/revenue-report/revenue.controller.js` | 6 | Nhận request, gọi service, trả response chuẩn |
| `src/modules/revenue-report/revenue.repository.js` | 57 | Câu SQL (tham số hóa) |
| `src/modules/revenue-report/revenue.routes.js` | 7 | Khai báo route + middleware phân quyền |
| `src/modules/revenue-report/revenue.service.js` | 20 | Nghiệp vụ |
| **Tổng** | **91** | |

## 3. API / trang cung cấp

| Method | Đường dẫn | Ai gọi được | Mô tả |
|---|---|---|---|
| GET | `/api/v1/admin/reports/revenue?from&to&group_by&route_id` | Admin | Chuỗi doanh thu + tổng + theo tuyến |

## 4. Cơ sở dữ liệu

- (chỉ đọc payments, bookings, trips, routes)

## 5. Phụ thuộc và hàm công khai

**Cần có các gói:** 00 (gồm reports-common)

**Hàm / lệnh công khai:**

- `getTotals(q)`
- `revenue(q)`

## 6. Cách ghép vào project

1. Giải nén **00-core-dung-chung** trước (nếu chưa có), sau đó giải nén gói này vào **cùng thư mục gốc** (cho phép ghi đè nếu hỏi).
2. Không cần sửa `src/routes/index.js`: module nào có mặt thì được tự gắn, thiếu thì chỉ in cảnh báo `[routes] Bỏ qua (chưa có module): …`.

## 7. Kiểm thử

Các kịch bản trong `tests/e2e.js` (gói 12) chứng minh chức năng này; kết quả lần chạy gần nhất: **tất cả ĐẠT (53/53 toàn bộ)**.

| Mã | Kịch bản | Kết quả |
|---|---|---|
| F2 | Doanh thu thực = tổng (amount − refunded) của payment success/refunded; khớp SQL độc lập | ĐẠT |
| F3 | Hủy vé có hoàn tiền: phần hoàn bị trừ khỏi doanh thu (CJ9TQ5XL hoàn 50%) | ĐẠT |
| F4 | Chuỗi doanh thu theo ngày điền đủ 30 ngày (kể cả ngày 0 đồng); tổng chuỗi = tổng | ĐẠT |
| F5 | Thống kê theo tuần / tháng / năm đều chạy và cùng tổng | ĐẠT |

Chạy: `npm test` (cần PostgreSQL, đã migrate; **xóa dữ liệu DB dev**).

## 8. Lưu ý

- `group_by=year` do TV5 thêm (đề yêu cầu "năm" nhưng API.md chưa có) — cần cập nhật API.md.
