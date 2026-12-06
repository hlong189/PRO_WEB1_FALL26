module.exports = async (client) => {
  await client.query(`
    INSERT INTO promotions (code, title, discount_type, discount_value, max_discount_amount, min_order_amount, start_date, end_date, usage_limit, status)
    VALUES
      ('CHAOBANMOI', 'Giảm 15% cho khách hàng đặt vé lần đầu', 'percent', 15, 50000, 200000, now() - interval '1 day', now() + interval '60 days', 500, 'active'),
      ('DALAT50K', 'Giảm thẳng 50.000đ tuyến Sài Gòn - Đà Lạt', 'fixed', 50000, NULL, 300000, now() - interval '1 day', now() + interval '30 days', 200, 'active')
    ON CONFLICT (code) DO NOTHING;
  `);

  await client.query(`
    INSERT INTO news (title, slug, summary, content, status)
    VALUES (
      'Mở rộng tuyến cao tốc Dầu Giây - Liên Khương rút ngắn thời gian đi Đà Lạt',
      'mo-rong-tuyen-cao-toc-dau-giay-lien-khuong',
      'Thời gian di chuyển từ TP.HCM đi Đà Lạt giảm còn khoảng 6 tiếng 30 phút.',
      'Hệ thống xe khách liên tỉnh chính thức cập nhật lộ trình mới qua tuyến cao tốc, giúp hành khách tiết kiệm thời gian và trải nghiệm hành trình êm ái hơn.',
      'published'
    )
    ON CONFLICT (slug) DO NOTHING;
  `);

  await client.query(`
    INSERT INTO faqs (category, question, answer, display_order) VALUES
      ('Đặt vé', 'Tôi có cần tạo tài khoản để đặt vé không?', 'Không bắt buộc. Bạn có thể đặt vé nhanh với tư cách khách và tra cứu vé qua mã đặt chỗ cùng email hoặc số điện thoại.', 1),
      ('Hủy & Đổi vé', 'Thời gian giữ ghế khi thanh toán là bao lâu?', 'Hệ thống giữ ghế tối đa 10 phút kể từ lúc xác nhận thông tin đặt chỗ.', 2);
  `);

  await client.query(`
    INSERT INTO policies (policy_type, title, content) VALUES
      ('booking', 'Chính sách đặt vé', 'Mỗi đơn đặt tối đa 5 ghế. Hành khách cần có mặt tại điểm đón trước giờ xe chạy tối thiểu 15 phút.'),
      ('change', 'Chính sách đổi vé', 'Hỗ trợ đổi chuyến 1 lần miễn phí trước giờ khởi hành 24 giờ nếu còn ghế trống.'),
      ('cancel', 'Chính sách hủy vé và hoàn tiền', 'Hủy trước >= 24h hoàn 100%; từ 6h đến dưới 24h hoàn 50%; dưới 6h không hoàn tiền.')
    ON CONFLICT (policy_type) DO UPDATE SET title = EXCLUDED.title, content = EXCLUDED.content;
  `);
};