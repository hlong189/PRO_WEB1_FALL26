const { sendSuccess } = require('../../utils/response');
const service = require('./dashboard.service');

module.exports = {
  overview: async (req, res) => sendSuccess(res, await service.overview(req.valid.query), 'Lấy báo cáo thành công'),
};
