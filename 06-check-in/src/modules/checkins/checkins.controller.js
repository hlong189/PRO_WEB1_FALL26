const { sendSuccess } = require('../../utils/response');
const service = require('./checkins.service');

async function create(req, res) {
  const { trip_id, ticket_code, qr_payload } = req.valid.body;
  const data = await service.checkIn({ tripId: trip_id, ticketCode: ticket_code, qrPayload: qr_payload, user: req.user });
  return sendSuccess(res, data, 'Check-in thành công', 201);
}
async function detail(req, res) {
  return sendSuccess(res, await service.getCheckIn(req.valid.params.id, req.user), 'OK');
}
module.exports = { create, detail };
