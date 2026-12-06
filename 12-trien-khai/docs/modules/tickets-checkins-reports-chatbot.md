# Module TV5: tickets · checkins · reports · chatbot (+ booking-admin)

## Bảng sở hữu
`tickets`, `check_ins`, `email_logs`, `chatbot_conversations`, `chatbot_messages`.
Đọc (không sửa cấu trúc): `bookings`, `booking_items`, `payments`, `trips`, `trip_seats`, `trip_staff`, `cancellation_rules`, `faqs`.

## Hợp đồng với TV4 (thanh toán)
```js
const tickets = require('../tickets');
// trong transaction xác nhận thanh toán (DATABASE 7.4 bước 5):
await tickets.issueTicketsForBooking(client, bookingId);
// SAU khi COMMIT:
tickets.sendTicketsEmail(bookingId);   // không throw; lỗi ghi vào email_logs
```

## Quy ước tính báo cáo
- Doanh thu thực = Σ(amount − refunded_amount) của payment `success`/`refunded`, theo `paid_at`, giờ VN.
- Vé bán = tickets `valid`/`checked_in` (theo `issued_at`).
- Lấp đầy = ghế `booked` / ghế bán được (không `unavailable`) của chuyến khởi hành trong khoảng; ghế `held` không tính vào tử số.

## Mã lỗi / tham số đề xuất bổ sung API.md
`BOOKING_NOT_CONFIRMED` (422), `QR_INVALID` (422); `group_by=year` cho báo cáo.

## Đã kiểm thử
`npm test` – 53 kịch bản.
