const { sendSuccess } = require('../../utils/response');
const service = require('./booking-admin.service');

module.exports = {
  list: async (req, res) => sendSuccess(res, await service.list(req.valid.query), 'Lấy danh sách đơn thành công'),
  detail: async (req, res) => sendSuccess(res, await service.detail(req.valid.params.booking_code), 'OK'),
  cancel: async (req, res) => sendSuccess(
    res, await service.cancel(req.valid.params.booking_code, req.valid.body, req.user), 'Đã hủy đơn'),
};
