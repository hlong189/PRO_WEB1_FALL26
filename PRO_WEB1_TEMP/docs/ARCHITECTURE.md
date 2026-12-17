# Kiến trúc

Express 5 + EJS (SSR) + PostgreSQL. Mỗi module trong `src/modules/<tên>` có routes (+ controller/service/validation khi cần).

| Module | Trách nhiệm |
|---|---|
| auth | Đăng ký, xác thực email, đăng nhập/đăng xuất, quên/đặt lại mật khẩu |
| users | Hồ sơ cá nhân, đổi mật khẩu, quản trị người dùng (khóa/mở khóa) |
| catalog | Bến xe, điểm đón/trả, tuyến, xe, sơ đồ ghế, quy tắc hủy vé |
| content | Tin tức, khuyến mãi, FAQ, chính sách |
| trips | Chuyến xe (draft → active → departed → completed/cancelled), tìm kiếm, gợi ý địa điểm |
| bookings | Giữ ghế, tạo/tra cứu/hủy đặt chỗ, hết hạn giữ chỗ (cron) |
| payments | Thanh toán giả lập (trang + API) |
| tickets | Phát hành vé, mã QR ký HMAC |
| checkins | Nhân viên soát vé bằng QR |
| reports | Doanh thu theo ngày/tuyến, vé theo trạng thái, tỷ lệ lấp đầy |
| chatbot | Trợ lý ảo theo từ khóa (tra cứu đặt chỗ, chính sách hủy, tìm chuyến, FAQ) |

Router: `src/routes/index.js` gắn API dưới `/api/v1` và các trang SSR. `/admin/*` yêu cầu vai trò admin.

## Luồng đặt vé
1. Chọn ghế → `trip_seats.status = held` (giữ 10 phút, `hold_token` lưu trong session).
2. Nhập thông tin + điểm đón/trả → tạo `bookings` (pending).
3. Thanh toán giả lập → `confirmPayment` (cùng transaction): payment success, ghế `booked`, phát hành vé, gửi email.
4. Hủy vé → hoàn tiền theo `cancellation_rules`, nhả ghế.

## Cơ sở dữ liệu
Migration ở `database/migrations` (node-pg-migrate), seed ở `database/seeds` (`index.js` cơ bản + `demo-data.js` mở rộng, chạy lại được). Lưu ý: `seats.bus_id` trỏ một xe nên mỗi xe có sơ đồ ghế riêng.
