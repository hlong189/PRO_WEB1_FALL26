module.exports = async (c) => {
  const faqs = [
    ['Làm sao để tra cứu vé đã đặt?', 'Bạn vào trang Tra cứu vé và nhập mã đặt chỗ cùng email hoặc số điện thoại đã dùng khi đặt vé.'],
    ['Hành khách cần mang gì khi lên xe?', 'Bạn xuất trình mã QR trong email vé điện tử hoặc mã vé để nhân viên soát vé trước khi lên xe.'],
    ['Hành lý xách tay được mang bao nhiêu?', 'Mỗi hành khách được mang tối đa 20kg hành lý, không mang hàng cấm hoặc hàng dễ cháy nổ.'],
    ['Tôi có thể thanh toán bằng hình thức nào?', 'Hệ thống hỗ trợ thanh toán bằng thẻ, ví điện tử và chuyển khoản (giả lập trong bản demo).'],
    ['Giữ chỗ được bao lâu?', 'Ghế được giữ trong 10 phút kể từ lúc chọn ghế. Quá thời gian mà chưa thanh toán, ghế sẽ được giải phóng.'],
  ];
  for (const [i, [q, a]] of faqs.entries()) await c.query(`INSERT INTO faqs (question,answer,display_order) VALUES ($1,$2,$3)`, [q, a, i + 1]);
  await c.query(`INSERT INTO policies (title,slug,content,policy_type) VALUES
    ('Chính sách hủy vé','huy-ve','Hủy trước 24 giờ hoàn 100%, từ 6 đến dưới 24 giờ hoàn 50%, dưới 6 giờ không hoàn.','cancellation'),
    ('Chính sách thanh toán','thanh-toan','Thanh toán trong thời gian giữ ghế.','payment'),
    ('Điều khoản sử dụng','dieu-khoan','Khách hàng đồng ý tuân thủ quy định vận chuyển.','terms')`);
  await c.query(`INSERT INTO news (title,slug,summary,content,status,published_at) VALUES
    ('Mở bán vé dịp cuối năm','mo-ban-ve-cuoi-nam','Đặt sớm có chỗ','Nội dung tin tức mẫu','published', now())`);
  await c.query(`INSERT INTO promotions (title,description,discount_label,start_at,end_at) VALUES
    ('Ưu đãi bạn mới','Giảm cho khách đặt lần đầu','Giảm 10%', now() - interval '1 day', now() + interval '30 days')`);
};
