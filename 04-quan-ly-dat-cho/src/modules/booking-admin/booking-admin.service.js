const { query, withTransaction } = require('../../config/db');
const { AppError, E } = require('../../utils/errors');
const { toVNIso } = require('../../utils/datetime');
const catalog = require('../catalog');
const repo = require('./booking-admin.repository');

async function list(filters) {
  const rows = await repo.list({ query }, filters);
  const total = rows[0] ? rows[0].total_rows : 0;
  return {
    items: rows.map((r) => ({
      booking_code: r.booking_code, status: r.status, total_amount: r.total_amount, seat_count: r.seat_count,
      contact_name: r.contact_name, contact_email: r.contact_email, contact_phone: r.contact_phone,
      route_name: r.route_name, trip_id: r.trip_id,
      departure_at: toVNIso(r.departure_at), created_at: toVNIso(r.created_at),
    })),
    pagination: { page: filters.page, limit: filters.limit, total, total_pages: Math.ceil(total / filters.limit) },
  };
}

async function detail(code) {
  const b = await repo.findDetail({ query }, code);
  if (!b) throw E.notFound('Không tìm thấy đơn đặt vé');
  const [items, payments] = await Promise.all([repo.findItems({ query }, b.id), repo.findPayments({ query }, b.id)]);
  return {
    booking_code: b.booking_code, status: b.status, total_amount: b.total_amount, refund_amount: b.refund_amount,
    cancel_reason: b.cancel_reason, cancelled_at: toVNIso(b.cancelled_at), created_at: toVNIso(b.created_at),
    contact: { full_name: b.contact_name, email: b.contact_email, phone: b.contact_phone },
    trip: { id: b.trip_id, route_name: b.route_name, status: b.trip_status,
            departure_at: toVNIso(b.departure_at), arrival_at: toVNIso(b.arrival_at) },
    pickup: b.pickup_name, dropoff: b.dropoff_name,
    passengers: items.map((i) => ({
      full_name: i.passenger_name, phone: i.passenger_phone, seat_number: i.seat_number, price: i.price,
      ticket_code: i.ticket_code, ticket_status: i.ticket_status, checked_in_at: toVNIso(i.checked_in_at),
    })),
    payments: payments.map((p) => ({ ...p, paid_at: toVNIso(p.paid_at), refunded_at: toVNIso(p.refunded_at) })),
  };
}

/**
 * Admin hủy đơn - MỘT transaction (DATABASE 7.5, 9.5):
 *  pending  : ghế về available, đơn cancelled, payment pending -> failed
 *  confirmed: tính hoàn tiền (theo cancellation_rules hoặc refund_percent admin chọn),
 *             ghế về available, vé -> cancelled, payment -> refunded (nếu có hoàn), đơn cancelled
 */
async function cancel(code, { refund_percent: overridePercent, reason }, admin) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT b.id, b.status, b.total_amount, t.status AS trip_status, t.departure_at
         FROM bookings b JOIN trips t ON t.id = b.trip_id
        WHERE b.booking_code = $1 FOR UPDATE OF b`, [code]);
    const b = rows[0];
    if (!b) throw E.notFound('Không tìm thấy đơn đặt vé');
    if (!['pending', 'confirmed'].includes(b.status)) {
      throw new AppError(422, 'CANCEL_NOT_ALLOWED', 'Đơn đã hủy hoặc hết hạn, không thể hủy lại');
    }
    if (['departed', 'completed'].includes(b.trip_status)) {
      throw new AppError(422, 'CANCEL_NOT_ALLOWED', 'Chuyến đã xuất bến, không thể hủy đơn');
    }
    if (b.status === 'confirmed') {
      const { rows: used } = await client.query(
        `SELECT 1 FROM tickets tk JOIN booking_items bi ON bi.id = tk.booking_item_id
          WHERE bi.booking_id = $1 AND tk.status = 'checked_in' LIMIT 1`, [b.id]);
      if (used.length) throw new AppError(422, 'CANCEL_NOT_ALLOWED', 'Có hành khách đã check-in, không thể hủy đơn');
    }

    let percent = 0; let refundAmount = 0; let ticketsCancelled = 0;
    if (b.status === 'confirmed') {
      const hours = (new Date(b.departure_at).getTime() - Date.now()) / 3600000;
      percent = overridePercent !== undefined ? overridePercent : await catalog.getRefundPercent(hours, client);
      refundAmount = Math.floor((b.total_amount * percent) / 100);
      const t = await client.query(
        `UPDATE tickets SET status = 'cancelled', cancelled_at = now()
          WHERE status = 'valid' AND booking_item_id IN (SELECT id FROM booking_items WHERE booking_id = $1)`, [b.id]);
      ticketsCancelled = t.rowCount;
      if (refundAmount > 0) {
        await client.query(
          `UPDATE payments SET status = 'refunded', refunded_amount = $2, refunded_at = now()
            WHERE booking_id = $1 AND status = 'success'`, [b.id, refundAmount]);
      }
    } else {
      await client.query(
        `UPDATE payments SET status = 'failed', failure_reason = 'Đơn bị hủy' WHERE booking_id = $1 AND status = 'pending'`, [b.id]);
    }

    await client.query(
      `UPDATE trip_seats SET status = 'available', hold_token = NULL, held_until = NULL,
              held_by_user_id = NULL, booking_id = NULL WHERE booking_id = $1`, [b.id]);

    const upd = await client.query(
      `UPDATE bookings SET status = 'cancelled', cancelled_at = now(), cancel_reason = $3, refund_amount = $4
        WHERE id = $1 AND status = $2`,
      [b.id, b.status, reason || `Admin #${admin.id} hủy đơn`, refundAmount]);
    if (upd.rowCount !== 1) throw new AppError(409, 'INTERNAL_ERROR', 'Đơn vừa được thay đổi, vui lòng thử lại');

    return { booking_code: code, status: 'cancelled', previous_status: b.status,
             refund_percent: percent, refund_amount: refundAmount, tickets_cancelled: ticketsCancelled };
  });
}

module.exports = { list, detail, cancel };
