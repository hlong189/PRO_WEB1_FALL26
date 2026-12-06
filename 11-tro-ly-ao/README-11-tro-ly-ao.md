# Chức năng 11 – Trợ lý ảo (Chatbot)

> Đồ án **Bus Ticket Booking System** (PRO_WEB1_FALL26) · Thành viên 5 – Vé điện tử, vận hành, báo cáo và trợ lý ảo

## 1. Mô tả

Chatbot theo luật (rule-based): tìm chuyến (tỉnh đi/đến, ngày, số người), tra cứu vé (mã đặt chỗ + email/SĐT), chính sách hủy/hoàn tiền (từ bảng cancellation_rules) và FAQ (bảng faqs). CHỈ trả lời từ dữ liệu thật; không có thì nói rõ, không bịa chuyến hay giá vé.

**Yêu cầu của đề liên quan:**

- A.11 Chatbot hỗ trợ tìm chuyến, tra cứu vé, giải đáp chính sách
- #8 Trả lời dựa trên dữ liệu thực tế, không tự tạo chuyến/giá vé
- #9 Không sa đà chatbot

## 2. Danh sách file

Đường dẫn tính từ thư mục gốc project — giải nén gói này vào đúng thư mục gốc là các file vào đúng chỗ.

| File | Dòng | Vai trò |
|---|---:|---|
| `database/migrations/1764200000008_chatbot.js` | 27 | Migration tạo/xóa bảng (có up và down) |
| `src/modules/chatbot/chatbot.controller.js` | 12 | Nhận request, gọi service, trả response chuẩn |
| `src/modules/chatbot/chatbot.nlp.js` | 133 | Phân tích câu hỏi tiếng Việt: bỏ dấu, tỉnh/thành, ngày, mã đặt chỗ |
| `src/modules/chatbot/chatbot.repository.js` | 19 | Câu SQL (tham số hóa) |
| `src/modules/chatbot/chatbot.routes.js` | 10 | Khai báo route + middleware phân quyền |
| `src/modules/chatbot/chatbot.service.js` | 129 | Nghiệp vụ |
| `src/modules/chatbot/chatbot.validation.js` | 7 | Joi kiểm tra dữ liệu vào |
| `src/modules/chatbot/index.js` | 1 | Cổng công khai của module (module khác CHỈ import từ file này) |
| `src/public/js/chat-widget.js` | 33 | JS khung chat (textContent, chống XSS) |
| `src/views/partials/chat-widget.ejs` | 12 | Khung chat nổi trên trang |
| **Tổng** | **383** | |

## 3. API / trang cung cấp

| Method | Đường dẫn | Ai gọi được | Mô tả |
|---|---|---|---|
| POST | `/api/v1/chatbot/messages` | Mọi người (rate limit 20 tin/phút/IP) | Gửi tin nhắn, nhận câu trả lời + gợi ý link |

## 4. Cơ sở dữ liệu

- chatbot_conversations, chatbot_messages (email/SĐT/mã đặt chỗ được che trước khi lưu)

## 5. Phụ thuộc và hàm công khai

**Cần có các gói:** 00 (bookings.lookupBooking, catalog, trips); 04 (booking-admin.detail dùng khi tra cứu vé)

**Hàm / lệnh công khai:**

- `answer(message, { ip })`

## 6. Cách ghép vào project

1. Giải nén **00-core-dung-chung** trước (nếu chưa có), sau đó giải nén gói này vào **cùng thư mục gốc** (cho phép ghi đè nếu hỏi).
2. Không cần sửa `src/routes/index.js`: module nào có mặt thì được tự gắn, thiếu thì chỉ in cảnh báo `[routes] Bỏ qua (chưa có module): …`.
3. Chạy migration: `npm run migrate:up` (gói này thêm: `1764200000008_chatbot.js`).

## 7. Kiểm thử

Các kịch bản trong `tests/e2e.js` (gói 12) chứng minh chức năng này; kết quả lần chạy gần nhất: **tất cả ĐẠT (53/53 toàn bộ)**.

| Mã | Kịch bản | Kết quả |
|---|---|---|
| G1 | Chào hỏi + hướng dẫn chức năng | ĐẠT |
| G2 | Tìm chuyến "TP.HCM đi Đà Lạt ngày mai" -> trả đúng chuyến/giá/ghế từ DB | ĐẠT |
| G3 | Không có chuyến -> nói rõ không có, không bịa | ĐẠT |
| G4 | Thiếu ngày / địa danh không có trong hệ thống -> hỏi lại hoặc nói chưa có thông tin | ĐẠT |
| G5 | Tra cứu vé: thiếu liên hệ -> hỏi thêm; sai liên hệ và mã không tồn tại -> cùng một câu trả lời | ĐẠT |
| G6 | Tra cứu đúng mã + email -> trả trạng thái đơn và vé; không lộ SĐT/thanh toán | ĐẠT |
| G7 | Chính sách hủy lấy từ bảng cancellation_rules: đổi dữ liệu -> câu trả lời đổi theo | ĐẠT |
| G8 | FAQ: trả lời đúng câu trả lời lưu trong DB | ĐẠT |
| G9 | Giới hạn: rỗng / > 500 ký tự -> 400; dùng conversation_id của người khác -> 404 | ĐẠT |
| G10 | Nhật ký hội thoại không lưu email/SĐT/mã đặt chỗ thật | ĐẠT |
| G11 | Chặn dò mã: tối đa 10 lần tra cứu/15 phút/IP | ĐẠT |
| G12 | Rate limit 20 tin/phút/IP -> 429 RATE_LIMITED | ĐẠT |

Chạy: `npm test` (cần PostgreSQL, đã migrate; **xóa dữ liệu DB dev**).

## 8. Lưu ý

- Chống dò mã: tra cứu cần mã + liên hệ; sai mã hay sai liên hệ trả CÙNG một câu; tối đa 10 lần/15 phút/IP.
- Khung chat: layout `main.ejs` chỉ chèn khi file partial tồn tại.
- `CHATBOT_API_KEY` để trống = rule-based; LLM (nếu thêm) chỉ nên diễn đạt lại, mọi con số vẫn lấy từ DB.
