const { sendSuccess } = require('../../utils/response');
const service = require('./ticket-stats.service');

const handler = (fn) => async (req, res) => sendSuccess(res, await fn(req.valid.query), 'Lấy báo cáo thành công');
module.exports = { bookings: handler(service.bookings), trips: handler(service.trips) };
