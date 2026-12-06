const config = require('../../config');
const { AppError } = require('../../utils/errors');
const { formatDateTimeVN } = require('../../utils/datetime');
const { formatVND } = require('../../utils/money');
const mailer = require('../../services/mailer');
const ticketsApi = require('../tickets');
const ticketQr = require('../ticket-qr');

/**
 * Gửi email vé - gọi SAU KHI COMMIT. Lỗi gửi mail chỉ được ghi log, không làm hỏng giao dịch.
 * QR được nhúng bằng cid để hiển thị được cả khi email client chặn ảnh từ xa.
 */
async function sendTicketsEmail(bookingId, { emailType = 'ticket' } = {}) {
  const tickets = await ticketsApi.listTicketsOfBookingId(bookingId);
  if (tickets.length === 0) return { ok: false, error: 'Đơn chưa có vé' };
  const head = tickets[0];

  const attachments = [];
  const items = [];
  for (const t of tickets) {
    const cid = `qr-${t.ticket_code}@busticket`;
    attachments.push({ filename: `${t.ticket_code}.png`, content: await ticketQr.toPngBuffer(t.ticket_code), cid });
    items.push({ ...t, cid, departureText: formatDateTimeVN(t.departure_at), priceText: formatVND(t.price) });
  }
  return mailer.sendMail({
    to: head.contact_email,
    subject: `Vé điện tử – Mã đặt chỗ ${head.booking_code}`,
    template: 'tickets/ticket-confirmation',
    data: {
      booking: head, tickets: items, baseUrl: config.baseUrl,
      totalText: formatVND(tickets.reduce((s, t) => s + t.price, 0)),
    },
    attachments, userId: head.user_id, bookingId, emailType,
  });
}

async function resendTickets(bookingCode) {
  const rows = await ticketsApi.listTicketsOfBookingCode(bookingCode);
  if (rows.length === 0 || rows[0].booking_status !== 'confirmed') {
    throw new AppError(422, 'BOOKING_NOT_CONFIRMED', 'Chỉ đơn đã xác nhận mới gửi lại được vé');
  }
  const r = await sendTicketsEmail(rows[0].booking_id);
  if (!r.ok) throw new AppError(500, 'INTERNAL_ERROR', 'Chưa gửi được email, vui lòng thử lại sau');
  return { sent_to: rows[0].contact_email };
}

module.exports = { sendTicketsEmail, resendTickets };
