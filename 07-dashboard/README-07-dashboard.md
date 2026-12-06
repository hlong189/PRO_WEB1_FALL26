# Chức năng 07 – Dashboard

> Đồ án **Bus Ticket Booking System** (PRO_WEB1_FALL26) · Thành viên 5 – Vé điện tử, vận hành, báo cáo và trợ lý ảo

## 1. Mô tả

Trang tổng quan kinh doanh cho Admin: 4 thẻ (doanh thu thực, vé đã bán, ghế còn trống, tỷ lệ lấp đầy), biểu đồ doanh thu (Chart.js), đơn theo trạng thái, doanh thu và lấp đầy theo tuyến, hiệu suất các chuyến gần nhất. Dashboard GOM số liệu từ 3 gói báo cáo (08, 09, 10).

**Yêu cầu của đề liên quan:**

- A.7 Xây dựng trang tổng quan tình hình kinh doanh

## 2. Danh sách file

Đường dẫn tính từ thư mục gốc project — giải nén gói này vào đúng thư mục gốc là các file vào đúng chỗ.

| File | Dòng | Vai trò |
|---|---:|---|
| `src/modules/dashboard/dashboard.controller.js` | 6 | Nhận request, gọi service, trả response chuẩn |
| `src/modules/dashboard/dashboard.pages.js` | 19 | Route trang SSR |
| `src/modules/dashboard/dashboard.routes.js` | 7 | Khai báo route + middleware phân quyền |
| `src/modules/dashboard/dashboard.service.js` | 26 | Nghiệp vụ |
| `src/modules/dashboard/index.js` | 1 | Cổng công khai của module (module khác CHỈ import từ file này) |
| `src/public/js/dashboard.js` | 12 | JS vẽ biểu đồ Chart.js (không inline - tương thích CSP) |
| `src/views/admin/reports/dashboard.ejs` | 73 | Trang dashboard (4 thẻ số liệu, biểu đồ, bảng) |
| **Tổng** | **144** | |

## 3. API / trang cung cấp

| Method | Đường dẫn | Ai gọi được | Mô tả |
|---|---|---|---|
| GET | `/api/v1/admin/reports/overview` | Admin | JSON tổng quan |
| GET | `/admin/reports` | Admin | Trang dashboard SSR |

## 4. Cơ sở dữ liệu

- (chỉ đọc — không có bảng riêng)

## 5. Phụ thuộc và hàm công khai

**Cần có các gói:** 00 (gồm reports-common); 08 (doanh thu); 09 (thống kê vé); 10 (lấp đầy)

**Hàm / lệnh công khai:**

- `overview(q)`

## 6. Cách ghép vào project

1. Giải nén **00-core-dung-chung** trước (nếu chưa có), sau đó giải nén gói này vào **cùng thư mục gốc** (cho phép ghi đè nếu hỏi).
2. Không cần sửa `src/routes/index.js`: module nào có mặt thì được tự gắn, thiếu thì chỉ in cảnh báo `[routes] Bỏ qua (chưa có module): …`.

## 7. Kiểm thử

Các kịch bản trong `tests/e2e.js` (gói 12) chứng minh chức năng này; kết quả lần chạy gần nhất: **tất cả ĐẠT (53/53 toàn bộ)**.

| Mã | Kịch bản | Kết quả |
|---|---|---|
| F1 | Phân quyền báo cáo: chỉ admin; tham số sai -> 400 | ĐẠT |
| H1 | Trang staff/admin render đúng dữ liệu, đúng quyền | ĐẠT |

Chạy: `npm test` (cần PostgreSQL, đã migrate; **xóa dữ liệu DB dev**).

## 8. Lưu ý

- Dữ liệu biểu đồ nhúng bằng `<script type="application/json">` nên không có JavaScript inline (tương thích CSP của helmet).
