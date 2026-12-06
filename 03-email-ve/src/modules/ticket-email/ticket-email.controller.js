const { sendSuccess } = require('../../utils/response');
const service = require('./ticket-email.service');

async function resend(req, res) {
  const data = await service.resendTickets(req.booking.booking_code);
  return sendSuccess(res, data, 'Đã gửi lại email vé');
}

module.exports = { resend };
