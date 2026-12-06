# Chức năng 05 – Soát vé

> Đồ án **Bus Ticket Booking System** (PRO_WEB1_FALL26) · Thành viên 5 – Vé điện tử, vận hành, báo cáo và trợ lý ảo

## 1. Mô tả

Nhân viên được phân công xem danh sách hành khách của chuyến (tổng / đã check-in / còn lại, không lộ SĐT/email) và lịch sử check-in; trang SSR có ô nhập mã/quét QR gọi sang chức năng Check-in. Staff không được phân công chuyến nhận 403; admin xem mọi chuyến.

**Yêu cầu của đề liên quan:**

- #5 Nhân viên chỉ soát vé thuộc chuyến được phân công

## 2. Danh sách file

Đường dẫn tính từ thư mục gốc project — giải nén gói này vào đúng thư mục gốc là các file vào đúng chỗ.

| File | Dòng | Vai trò |
|---|---:|---|
| `src/modules/boarding/boarding.controller.js` | 20 | Nhận request, gọi service, trả response chuẩn |
| `src/modules/boarding/boarding.pages.js` | 24 | Route trang SSR |
| `src/modules/boarding/boarding.repository.js` | 18 | Câu SQL (tham số hóa) |
| `src/modules/boarding/boarding.routes.js` | 12 | Khai báo route + middleware phân quyền |
| `src/modules/boarding/boarding.service.js` | 46 | Nghiệp vụ |
| `src/modules/boarding/index.js` | 7 | Cổng công khai của module (module khác CHỈ import từ file này) |
| `src/public/js/staff-checkin.js` | 43 | JS trang soát vé: gọi POST /check-ins, hiển thị kết quả |
| `src/views/staff/passengers.ejs` | 44 | Trang soát vé: tổng/đã check-in/còn lại, ô nhập mã, bảng hành khách |
| `src/views/staff/trips.ejs` | 22 | Trang danh sách chuyến được phân công |
| **Tổng** | **236** | |

## 3. API / trang cung cấp

| Method | Đường dẫn | Ai gọi được | Mô tả |
|---|---|---|---|
| GET | `/api/v1/staff/trips/:id/passengers` | Staff được phân công, admin | Hành khách + tổng hợp |
| GET | `/api/v1/staff/trips/:id/check-ins` | Staff được phân công, admin | Lịch sử check-in của chuyến |
| GET | `/staff/trips, /staff/trips/:id/passengers` | Staff, admin | Trang SSR soát vé |

## 4. Cơ sở dữ liệu

- (đọc tickets, check_ins, trip_staff — không có bảng riêng)

## 5. Phụ thuộc và hàm công khai

**Cần có các gói:** 00; 01 (listTicketsOfTrip); 06 (trang soát vé gọi POST /check-ins)

**Hàm / lệnh công khai:**

- `assertTripAccess(user, tripId)  — dùng lại cho Check-in`
- `listPassengers(tripId)`

## 6. Cách ghép vào project

1. Giải nén **00-core-dung-chung** trước (nếu chưa có), sau đó giải nén gói này vào **cùng thư mục gốc** (cho phép ghi đè nếu hỏi).
2. Không cần sửa `src/routes/index.js`: module nào có mặt thì được tự gắn, thiếu thì chỉ in cảnh báo `[routes] Bỏ qua (chưa có module): …`.

## 7. Kiểm thử

Các kịch bản trong `tests/e2e.js` (gói 12) chứng minh chức năng này; kết quả lần chạy gần nhất: **tất cả ĐẠT (53/53 toàn bộ)**.

| Mã | Kịch bản | Kết quả |
|---|---|---|
| D2 | Staff KHÔNG được phân công chuyến -> 403 | ĐẠT |
| D13 | Danh sách hành khách chuyến soon: có tổng/đã check-in/còn lại, không lộ SĐT/email | ĐẠT |
| D14 | Danh sách lượt check-in của chuyến + chi tiết 1 lượt | ĐẠT |
| H1 | Trang staff/admin render đúng dữ liệu, đúng quyền | ĐẠT |

Chạy: `npm test` (cần PostgreSQL, đã migrate; **xóa dữ liệu DB dev**).

## 8. Lưu ý

- Kiểm tra QUYỀN trước mọi thứ khác để staff trái tuyến không dò được thông tin vé.
- Giao diện: kết quả hiển thị bằng chữ + màu, vùng `aria-live`, dùng `textContent`.
