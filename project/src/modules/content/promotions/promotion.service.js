const repo = require('./promotion.repository');

const httpError = (status, message) => Object.assign(new Error(message), { status });

exports.listPromotions = () => repo.findAll();
exports.createPromotion = (data) => repo.insert(data);
exports.updatePromotion = async (id, data) => {
  const updated = await repo.update(id, data);
  if (!updated) throw httpError(404, 'Không tìm thấy mã khuyến mãi.');
  return updated;
};
exports.deletePromotion = async (id) => {
  const deleted = await repo.remove(id);
  if (!deleted) throw httpError(404, 'Không tìm thấy mã khuyến mãi.');
};

// Hàm dùng chung cho TV4 (bookings) áp dụng mã giảm giá
exports.applyPromotion = async (code, orderAmount) => {
  const promo = await repo.findActiveByCode(code);
  if (!promo) throw httpError(422, 'Mã khuyến mãi không hợp lệ hoặc đã hết hạn.');
  if (orderAmount < promo.min_order_amount) {
    throw httpError(422, `Đơn hàng tối thiểu ${promo.min_order_amount.toLocaleString('vi-VN')}đ mới được áp dụng mã này.`);
  }

  let discountAmount = promo.discount_type === 'fixed'
    ? promo.discount_value
    : Math.floor((orderAmount * promo.discount_value) / 100);

  if (promo.max_discount_amount && discountAmount > promo.max_discount_amount) {
    discountAmount = promo.max_discount_amount;
  }
  return { promotion: promo, discountAmount: Math.min(discountAmount, orderAmount) };
};