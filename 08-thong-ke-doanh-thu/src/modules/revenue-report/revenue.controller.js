const { sendSuccess } = require('../../utils/response');
const service = require('./revenue.service');

module.exports = {
  revenue: async (req, res) => sendSuccess(res, await service.revenue(req.valid.query), 'Lấy báo cáo thành công'),
};
