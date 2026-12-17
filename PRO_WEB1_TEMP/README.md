# Bus Ticket Booking System

Ứng dụng được ghép theo một cấu trúc chạy duy nhất: Express SSR ở `src/`, PostgreSQL dùng chung ở `database/migrations/`, dữ liệu demo ở `database/seeds/`.

## Chạy bằng Docker Compose

1. Sao chép `.env.example` thành `.env` và thay ba secret bằng chuỗi ngẫu nhiên dài.
2. Chạy `docker compose up --build`.
3. Mở `http://localhost:3000`.

Compose đợi PostgreSQL sẵn sàng, chạy migrations, nạp dữ liệu demo theo cách idempotent rồi khởi chạy server. PostgreSQL lưu bền trong volume `postgres_data`.

## Chạy local

1. Cài Node.js 20+ và PostgreSQL 16+.
2. Sao chép `.env.example` thành `.env`, đặt `DATABASE_URL` trỏ đến PostgreSQL local.
3. Chạy `npm install`, `npm run setup`, rồi `npm start`.

`npm run setup` chạy migrations và dữ liệu demo. Để chạy chế độ phát triển, dùng `npm run dev` sau khi setup.

## Tài khoản demo

Seed tạo sẵn tài khoản `admin@bus.local`, `staff@bus.local` và `customer@bus.local`; mật khẩu cho cả ba tài khoản là `Demo1234!`. Đây chỉ là thông tin dùng cho demo.

Email chạy ở chế độ JSON mặc định. Nội dung email được ghi vào log ứng dụng; API đăng ký/đặt lại mật khẩu cũng trả về đường dẫn thao tác trong môi trường development.

## Module đã được nối

- TV1: đăng ký, xác minh email, đăng nhập/đăng xuất, hồ sơ, lịch sử đặt vé, đổi/đặt lại mật khẩu, phân quyền và khóa người dùng.
- TV2: bến/điểm đón trả/tuyến/sơ đồ ghế/xe, quy tắc hủy, tin tức, khuyến mãi, FAQ và chính sách.
- TV3: gợi ý địa điểm, tìm chuyến, chi tiết, lập lịch và vòng đời chuyến dùng PostgreSQL.
- TV4: giữ ghế, checkout khách/tài khoản, thanh toán giả lập, tra cứu, hủy và email đặt chỗ.
- TV5: vé điện tử có QR ký số, email vé, check-in theo chuyến được phân công, dashboard/báo cáo và trợ lý FAQ.

API có prefix `/api/v1`. `1764200000005_unified-member-schema.js` mở rộng schema dùng chung để tương thích các module thành viên; các adapter demo bằng dữ liệu trong bộ nhớ không được dùng bởi app chính.

## Dữ liệu demo (sau `npm run setup`)
- 9 tuyến (HCM–Vũng Tàu, HCM–Cần Thơ, Đà Lạt–HCM, Hà Nội–Hải Phòng, Hà Nội–Đà Nẵng, …), ~180 chuyến trong 10 ngày tới, mỗi xe có sơ đồ ghế 40 chỗ riêng.
- Chuyến `DEMO-CHECKIN` khởi hành sau ~90 phút (đã có vé) để thử soát vé bằng tài khoản `staff@bus.local`; `DEMO-DRAFT` là chuyến nháp để thử mở bán.
- Đơn mẫu: khách hàng (đã xác nhận / đã hủy / chờ thanh toán) và khách vãng lai (tra cứu bằng mã + email `khach.vanglai@example.com`). Mã đơn được in ra khi chạy seed.
- Tin tức, khuyến mãi, FAQ, chính sách, quy tắc hủy vé đã có sẵn; thống kê doanh thu 10 ngày gần nhất.
- Admin: `/admin/dashboard` (doanh thu theo ngày/tuyến, vé theo trạng thái, tỷ lệ lấp đầy), `/admin/users` (khóa/mở khóa tài khoản).

## Cấu trúc thư mục
```
src/{config,middlewares,routes,modules,views,public,services,utils}
modules: auth users catalog content trips bookings payments tickets checkins reports chatbot
database/{migrations,seeds}   docs/   tests/   DESIGN.md   Dockerfile   compose.yaml
```
Xem `docs/ARCHITECTURE.md`, `docs/API.md`, `DESIGN.md`. Chạy kiểm thử: `npm test`. Build lại CSS Tailwind: `npm run build:css`.

## Lỗi "invalid csrf token" khi đăng nhập trong Docker
Nguyên nhân thường gặp là cookie `Secure` khi chạy qua HTTP. Cookie chỉ bật `Secure` khi `BASE_URL` bắt đầu bằng `https://` (hoặc `COOKIE_SECURE=true`).

## Email (xác thực tài khoản, quên mật khẩu, vé điện tử)
- Docker: đã kèm **Mailpit**. Đăng ký tài khoản rồi mở http://localhost:8025 để xem thư xác thực và bấm đường dẫn trong thư.
<<<<<<< HEAD
- Gửi thư thật: tạo file `.env` cạnh `compose.yaml` với `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` (Gmail cần *App Password*, bật xác minh 2 bước), `BASE_URL` đúng địa chỉ truy cập để đường dẫn trong thư mở được.
- Thư gửi lỗi được ghi ở bảng `email_logs` (cột `status`, `error_message`).
=======
- Gửi thư thật (Docker): tạo file `.env` cạnh `compose.yaml` với `DOCKER_SMTP_HOST`, `DOCKER_SMTP_PORT`, `DOCKER_SMTP_USER`, `DOCKER_SMTP_PASSWORD`, `DOCKER_MAIL_FROM` (Gmail cần *App Password*, bật xác minh 2 bước), `BASE_URL` đúng địa chỉ truy cập để đường dẫn trong thư mở được.
- Thư gửi lỗi được ghi ở bảng `email_logs` (cột `status`, `error_message`).
- Chẩn đoán: `docker compose logs web | findstr mail` sẽ cho biết `[mail] SMTP sẵn sàng` hoặc lý do không kết nối được. Khi đăng ký, nếu gửi thư lỗi, trang đăng ký hiển thị lý do.
>>>>>>> 440519b (Cap nhat source code moi)
