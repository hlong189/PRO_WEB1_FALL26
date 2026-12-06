const config = require('../../config');
const { query, withTransaction } = require('../../config/db');
const { AppError, E } = require('../../utils/errors');
const { toVNIso, formatDateTimeVN } = require('../../utils/datetime');
const tickets = require('../tickets');
const ticketQr = require('../ticket-qr');
const boarding = require('../boarding');
const repo = require('./checkins.repository');

/** Lượt thử thất bại chỉ ghi log ứng dụng, không lưu bảng (DATABASE 4.5) */
function logAttempt(result, ctx) {
  console.info(JSON.stringify({ evt: 'checkin', result, ...ctx, at: new Date().toISOString() }));
}

function assertWindowOpen(trip) {
  if (trip.status !== 'active') {
    throw new AppError(422, 'CHECKIN_NOT_OPEN', 'Chuyến không ở trạng thái cho phép check-in');
  }
  const opensAt = new Date(new Date(trip.departure_at).getTime() - config.checkinOpenHoursBefore * 3600 * 1000);
  if (Date.now() < opensAt.getTime()) {
    throw new AppError(422, 'CHECKIN_NOT_OPEN',
      `Chưa đến giờ check-in (mở từ ${formatDateTimeVN(opensAt)})`);
  }
}

/**
 * Thứ tự kiểm tra (API 8.2): quyền chuyến -> chữ ký QR -> vé tồn tại -> đúng chuyến
 *   -> chuyến active + trong khung giờ -> trạng thái vé -> (giao dịch) check-in nguyên tử.
 * Quyền kiểm tra ĐẦU TIÊN để staff không được phân công không dò được thông tin vé.
 */
async function checkIn({ tripId, ticketCode, qrPayload, user }) {
  const ctx = { trip_id: tripId, staff_id: user.id };
  try {
    const trip = await boarding.assertTripAccess(user, tripId);

    let code = ticketCode;
    if (qrPayload) {
      code = ticketQr.verifyQrPayload(qrPayload);
      if (!code) throw new AppError(422, 'QR_INVALID', 'Mã QR không hợp lệ hoặc đã bị chỉnh sửa');
    }

    const ticket = await tickets.findTicketByCode(code);
    if (!ticket) throw E.notFound('Không tìm thấy vé');
    if (ticket.trip_id !== tripId) {
      throw new AppError(422, 'TICKET_WRONG_TRIP', 'Vé này không thuộc chuyến đang soát');
    }
    assertWindowOpen(trip);

    if (ticket.status === 'cancelled') throw new AppError(422, 'TICKET_CANCELLED', 'Vé đã bị hủy');
    if (ticket.status === 'checked_in') {
      throw new AppError(409, 'TICKET_ALREADY_CHECKED_IN', 'Vé đã được check-in trước đó',
        { data: { ticket_code: ticket.ticket_code, checked_in_at: toVNIso(ticket.checked_in_at) } });
    }

    const result = await withTransaction(async (client) => {
      const ok = await repo.markTicketCheckedIn(client, ticket.id);
      if (!ok) {                                  // người khác vừa check-in (race) hoặc vừa hủy
        const st = await repo.getTicketStatus(client, ticket.id);
        if (st === 'cancelled') throw new AppError(422, 'TICKET_CANCELLED', 'Vé đã bị hủy');
        throw new AppError(409, 'TICKET_ALREADY_CHECKED_IN', 'Vé đã được check-in trước đó');
      }
      return repo.insertCheckIn(client, ticket.id, user.id);
    });

    logAttempt('success', { ...ctx, ticket_code: ticket.ticket_code });
    return {
      check_in_id: result.id,
      checked_in_at: toVNIso(result.checked_in_at),
      ticket_code: ticket.ticket_code,
      passenger_name: ticket.passenger_name,
      seat_number: ticket.seat_number,
    };
  } catch (err) {
    if (err.isAppError) logAttempt('fail:' + err.code, ctx);
    throw err;
  }
}

async function getCheckIn(id, user) {
  const row = await repo.findCheckInById({ query }, id);
  if (!row) throw E.notFound('Không tìm thấy lượt check-in');
  await boarding.assertTripAccess(user, row.trip_id);
  return {
    id: row.id, ticket_code: row.ticket_code, passenger_name: row.passenger_name,
    seat_number: row.seat_number, staff_name: row.staff_name, trip_id: row.trip_id,
    checked_in_at: toVNIso(row.checked_in_at),
  };
}

module.exports = { checkIn, getCheckIn };
