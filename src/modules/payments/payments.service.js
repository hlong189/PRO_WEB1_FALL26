'use strict';
// Façade: nghiệp vụ thanh toán dùng chung transaction với đặt chỗ nên nằm trong bookings.service.
const { confirmPayment } = require('../bookings/bookings.service');
module.exports = { confirmPayment };
