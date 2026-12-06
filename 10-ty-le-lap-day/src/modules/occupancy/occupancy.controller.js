const { sendSuccess } = require('../../utils/response');
const service = require('./occupancy.service');

module.exports = {
  seats: async (req, res) => sendSuccess(res, await service.seats(req.valid.query), 'Lấy báo cáo thành công'),
};
