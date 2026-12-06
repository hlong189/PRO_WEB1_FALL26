# Chức năng 10 – Tỷ lệ lấp đầy

> Đồ án **Bus Ticket Booking System** (PRO_WEB1_FALL26) · Thành viên 5 – Vé điện tử, vận hành, báo cáo và trợ lý ảo

## 1. Mô tả

Tỷ lệ lấp đầy = ghế `booked` ÷ ghế bán được × 100 (làm tròn 1 chữ số). Mẫu số loại ghế bị khóa (`unavailable`); tử số CHỈ tính ghế đã bán thành công, không tính ghế đang giữ (`held`). Theo tuyến và theo thời gian (ngày giờ khởi hành).

**Yêu cầu của đề liên quan:**

- A.10 Tính tỷ lệ ghế đã bán trên tổng số ghế có thể bán
- #7 Không tính ghế đang giữ hoặc ghế bị khóa

## 2. Danh sách file

Đường dẫn tính từ thư mục gốc project — giải nén gói này vào đúng thư mục gốc là các file vào đúng chỗ.

| File | Dòng | Vai trò |
|---|---:|---|
| `src/modules/occupancy/index.js` | 2 | Cổng công khai của module (module khác CHỈ import từ file này) |
| `src/modules/occupancy/occupancy.controller.js` | 6 | Nhận request, gọi service, trả response chuẩn |
| `src/modules/occupancy/occupancy.repository.js` | 56 | Câu SQL (tham số hóa) |
| `src/modules/occupancy/occupancy.routes.js` | 7 | Khai báo route + middleware phân quyền |
| `src/modules/occupancy/occupancy.service.js` | 22 | Nghiệp vụ |
| **Tổng** | **93** | |

## 3. API / trang cung cấp

| Method | Đường dẫn | Ai gọi được | Mô tả |
|---|---|---|---|
| GET | `/api/v1/admin/reports/seats` | Admin | Tổng ghế, lấp đầy theo tuyến và theo thời gian |

## 4. Cơ sở dữ liệu

- (chỉ đọc trip_seats, trips, routes)

## 5. Phụ thuộc và hàm công khai

**Cần có các gói:** 00 (gồm reports-common)

**Hàm / lệnh công khai:**

- `getSeatTotals(q)`
- `seats(q)`

## 6. Cách ghép vào project

1. Giải nén **00-core-dung-chung** trước (nếu chưa có), sau đó giải nén gói này vào **cùng thư mục gốc** (cho phép ghi đè nếu hỏi).
2. Không cần sửa `src/routes/index.js`: module nào có mặt thì được tự gắn, thiếu thì chỉ in cảnh báo `[routes] Bỏ qua (chưa có module): …`.

## 7. Kiểm thử

Các kịch bản trong `tests/e2e.js` (gói 12) chứng minh chức năng này; kết quả lần chạy gần nhất: **tất cả ĐẠT (53/53 toàn bộ)**.

| Mã | Kịch bản | Kết quả |
|---|---|---|
| F7 | Tỷ lệ lấp đầy = ghế booked / ghế bán được; KHÔNG tính ghế đang giữ & ghế bị khóa | ĐẠT |
| F8 | Ghế đang giữ (held) không được tính là đã bán và không làm tăng tỷ lệ lấp đầy | ĐẠT |

Chạy: `npm test` (cần PostgreSQL, đã migrate; **xóa dữ liệu DB dev**).

## 8. Lưu ý

- Ví dụ có kiểm chứng (test F7): chuyến 12 ghế, khóa 1 ghế → 11 ghế bán được; 3 ghế booked → 3 ÷ 11 = 27,3%.
