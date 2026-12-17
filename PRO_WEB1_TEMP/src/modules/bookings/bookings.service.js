'use strict';
/**
 * Dịch vụ đặt chỗ + sơ đồ ghế + thanh toán giả lập (TV4).
 * Nguyên tắc:
 *  - trip_seats là nguồn sự thật duy nhất của trạng thái ghế.
 *  - Mọi thay đổi ghế/đơn/thanh toán nằm trong 1 transaction, khóa dòng bằng SELECT ... FOR UPDATE
 *    theo thứ tự id tăng dần (tránh deadlock).
 *  - Ghế chỉ chuyển 'booked' khi thanh toán thành công. Giá luôn tính lại ở backend.
 */
const db = require('../../config/db');
const config = require('../../config/env');
const { E } = require('../../utils/errors');
const codes = require('../../utils/codes');
const { sendMail, layout } = require('../../services/mailer');
const tripsSvc = require('../trips/trips.service');
const { fmtDateTime } = require('../../utils/datetime');
const { fmtMoney } = require('../../utils/money');
const { esc } = require('../../utils/status');

function optional(rel) {
  try {
    return require(rel);
  } catch (e) {
    if (e.code !== 'MODULE_NOT_FOUND') throw e;
    return null;
  }
}
const ticketsSvc = () => optional('../tickets/tickets.service');

const HOLD_MIN = () => config.seatHoldMinutes;
const MAX_SEATS = () => config.seatMaxPerBooking;
const RESET_SEAT = `status='available', hold_token=NULL, held_until=NULL, held_by_user_id=NULL, booking_id=NULL`;

/* ------------------------------------------------------------------ *
 * Sinh ghế cho chuyến / đếm ghế trống
 * ------------------------------------------------------------------ */
async function generateTripSeats(client, tripId) {
  const r = await db.query(
    `INSERT INTO trip_seats (trip_id, seat_id, status)
     SELECT t.id, s.id, 'available' FROM trips t JOIN seats s ON s.bus_id = t.bus_id AND s.is_active
      WHERE t.id = $1
     ON CONFLICT (trip_id, seat_id) DO NOTHING`,
    [tripId],
    client
  );
  return r.rowCount;
}

async function countAvailableSeats(tripIds) {
  const ids = (tripIds || []).map(Number).filter(Number.isInteger);
  const map = new Map(ids.map((i) => [i, 0]));
  if (!ids.length) return map;
  const rows = await db.many(
    `SELECT trip_id, count(*)::int AS n FROM trip_seats ts
      WHERE trip_id = ANY($1) AND ${tripsSvc.AVAILABLE_SQL} GROUP BY trip_id`,
    [ids]
  );
  rows.forEach((r) => map.set(r.trip_id, r.n));
  return map;
}

/* ------------------------------------------------------------------ *
 * Sơ đồ ghế
 * ------------------------------------------------------------------ */
async function getSeatMap(tripId, client) {
  const trip = await db.one(`SELECT id, status, departure_at, base_price FROM trips WHERE id = $1`, [tripId], client);
  if (!trip || trip.status === 'draft') throw E.notFound('Không tìm thấy chuyến xe');
  const seats = await db.many(
    `SELECT ts.id AS trip_seat_id, s.id AS seat_id, s.seat_number, s.floor, s.row_no, s.col_no, s.seat_type,
            CASE WHEN ts.status = 'held' AND ts.held_until <= now() THEN 'available' ELSE ts.status END AS status
       FROM trip_seats ts JOIN seats s ON s.id = ts.seat_id
      WHERE ts.trip_id = $1
      ORDER BY s.floor, s.row_no, s.col_no, s.seat_number`,
    [tripId],
    client
  );
  const counts = { available: 0, held: 0, booked: 0, unavailable: 0 };
  seats.forEach((s) => {
    s.price = trip.base_price;
    counts[s.status]++;
  });
  return {
    trip_id: trip.id,
    trip_status: trip.status,
    bookable: tripsSvc.isTripBookable(trip),
    hold_minutes: HOLD_MIN(),
    max_seats: MAX_SEATS(),
    base_price: trip.base_price,
    server_time: new Date().toISOString(),
    seats,
    counts,
  };
}

/* ------------------------------------------------------------------ *
 * Hết hạn giữ ghế / đơn
 * ------------------------------------------------------------------ */
/** Dọn ghế giữ quá hạn + đơn chờ thanh toán quá hạn. An toàn khi chạy song song (SKIP LOCKED). */
async function expireDueHolds() {
  return db.withTransaction(async (client) => {
    const bk = await db.query(
      `WITH c AS (SELECT id FROM bookings WHERE status = 'pending' AND expires_at <= now() ORDER BY id FOR UPDATE SKIP LOCKED)
       UPDATE bookings b SET status = 'expired' FROM c WHERE b.id = c.id RETURNING b.id`,
      [],
      client
    );
    const st = await db.query(
      `WITH c AS (SELECT id FROM trip_seats WHERE status = 'held' AND held_until <= now() ORDER BY id FOR UPDATE SKIP LOCKED)
       UPDATE trip_seats ts SET ${RESET_SEAT} FROM c WHERE ts.id = c.id`,
      [],
      client
    );
    return { expired_bookings: bk.rowCount, released_seats: st.rowCount };
  });
}

/* ------------------------------------------------------------------ *
 * Giữ ghế (không bắt buộc – đặt chỗ cũng tự giữ ghế)
 * ------------------------------------------------------------------ */
function uniqueIds(arr) {
  return [...new Set((arr || []).map(Number).filter((n) => Number.isInteger(n) && n > 0))];
}

async function lockSeats(client, tripId, ids) {
  return db.many(
    `SELECT ts.id, ts.status, ts.hold_token, ts.held_until, ts.booking_id, s.seat_number
       FROM trip_seats ts JOIN seats s ON s.id = ts.seat_id
      WHERE ts.trip_id = $1 AND ts.id = ANY($2)
      ORDER BY ts.id FOR UPDATE OF ts`,
    [tripId, ids],
    client
  );
}

/** Ghế "lấy được" cho phiên giữ `token`: trống, giữ hết hạn, hoặc đang giữ bằng chính token đó (chưa gắn đơn). */
function takeable(row, token) {
  if (row.status === 'available') return true;
  if (row.status === 'held') {
    if (new Date(row.held_until).getTime() <= Date.now()) return true;
    return !!token && row.hold_token === token && row.booking_id === null;
  }
  return false;
}

function seatConflict(rows, token) {
  const bad = rows.filter((r) => !takeable(r, token)).map((r) => r.seat_number);
  if (!bad.length) return null;
  return E.conflict('SEAT_UNAVAILABLE', `Ghế ${bad.join(', ')} vừa được người khác giữ hoặc đã đặt. Vui lòng chọn ghế khác.`, { seats: bad });
}

async function holdSeats({ tripId, tripSeatIds, userId = null, holdToken = null }) {
  const ids = uniqueIds(tripSeatIds);
  if (!ids.length) throw E.validation([{ field: 'seat_ids', message: 'Vui lòng chọn ít nhất 1 ghế' }]);
  if (ids.length > MAX_SEATS()) throw E.unprocessable('SEAT_LIMIT_EXCEEDED', `Chỉ được chọn tối đa ${MAX_SEATS()} ghế mỗi đơn`);
  return db.withTransaction(async (client) => {
    const trip = await db.one(`SELECT id, status, departure_at FROM trips WHERE id = $1`, [tripId], client);
    if (!trip) throw E.notFound('Không tìm thấy chuyến xe');
    if (!tripsSvc.isTripBookable(trip)) throw E.unprocessable('TRIP_NOT_BOOKABLE', 'Chuyến xe không còn nhận đặt vé');
    if (holdToken) {
      await db.query(`UPDATE trip_seats SET ${RESET_SEAT} WHERE hold_token = $1 AND booking_id IS NULL AND status = 'held' AND trip_id = $2 AND id <> ALL($3)`, [holdToken, tripId, ids], client);
    }
    const rows = await lockSeats(client, tripId, ids);
    if (rows.length !== ids.length) throw E.validation([{ field: 'seat_ids', message: 'Có ghế không thuộc chuyến này' }]);
    const bad = seatConflict(rows, holdToken);
    if (bad) throw bad;
    const token = holdToken || codes.holdToken();
    const up = await db.one(
      `WITH u AS (
         UPDATE trip_seats SET status = 'held', hold_token = $2, held_until = now() + make_interval(mins => $3), held_by_user_id = $4, booking_id = NULL
          WHERE id = ANY($1) RETURNING held_until)
       SELECT max(held_until) AS held_until FROM u`,
      [ids, token, HOLD_MIN(), userId],
      client
    );
    return { hold_token: token, expires_at: up.held_until, seat_ids: ids, hold_minutes: HOLD_MIN() };
  });
}

async function releaseHold(holdToken) {
  if (!holdToken) return 0;
  const r = await db.query(`UPDATE trip_seats SET ${RESET_SEAT} WHERE hold_token = $1 AND booking_id IS NULL AND status = 'held'`, [holdToken]);
  return r.rowCount;
}

/* ------------------------------------------------------------------ *
 * Báo giá & tạo đơn
 * ------------------------------------------------------------------ */
async function quote(tripId, tripSeatIds) {
  const ids = uniqueIds(tripSeatIds);
  const trip = await db.one(`SELECT id, base_price FROM trips WHERE id = $1`, [tripId]);
  if (!trip) throw E.notFound('Không tìm thấy chuyến xe');
  const rows = ids.length
    ? await db.many(`SELECT ts.id, s.seat_number FROM trip_seats ts JOIN seats s ON s.id = ts.seat_id WHERE ts.trip_id = $1 AND ts.id = ANY($2) ORDER BY s.floor, s.row_no, s.col_no`, [tripId, ids])
    : [];
  const subtotal = rows.length * trip.base_price;
  return { trip_id: trip.id, unit_price: trip.base_price, seat_count: rows.length, seats: rows.map((r) => r.seat_number), subtotal, service_fee: 0, total: subtotal };
}

async function newBookingCode(client) {
  for (let i = 0; i < 8; i++) {
    const code = codes.bookingCode();
    const hit = await db.one(`SELECT 1 FROM bookings WHERE booking_code = $1`, [code], client);
    if (!hit) return code;
  }
  throw new Error('Không tạo được mã đặt chỗ duy nhất');
}

/**
 * Tạo đơn pending + giữ ghế HOLD phút.
 * input: { tripId, tripSeatIds, contact:{name,email,phone}, passengers:[{trip_seat_id,name,phone}],
 *          pickupTripStopId, dropoffTripStopId, userId, holdToken }
 */
async function createBooking(input) {
  const ids = uniqueIds(input.tripSeatIds);
  if (!ids.length) throw E.validation([{ field: 'seat_ids', message: 'Vui lòng chọn ít nhất 1 ghế' }]);
  if (ids.length > MAX_SEATS()) throw E.unprocessable('SEAT_LIMIT_EXCEEDED', `Chỉ được chọn tối đa ${MAX_SEATS()} ghế mỗi đơn`);
  const code = await db.withTransaction(async (client) => {
    const trip = await db.one(`SELECT id, status, departure_at, base_price FROM trips WHERE id = $1 FOR SHARE`, [input.tripId], client);
    if (!trip) throw E.notFound('Không tìm thấy chuyến xe');
    if (!tripsSvc.isTripBookable(trip)) throw E.unprocessable('TRIP_NOT_BOOKABLE', 'Chuyến xe không còn nhận đặt vé');

    const rows = await lockSeats(client, trip.id, ids);
    if (rows.length !== ids.length) throw E.validation([{ field: 'seat_ids', message: 'Có ghế không thuộc chuyến này' }]);
    const bad = seatConflict(rows, input.holdToken);
    if (bad) throw bad;

    // Điểm đón/trả phải thuộc chuyến, đúng loại và đón trước trả
    const stops = await db.many(`SELECT id, stop_type, stop_order FROM trip_stops WHERE trip_id = $1 AND id = ANY($2)`, [trip.id, [input.pickupTripStopId, input.dropoffTripStopId]], client);
    const pu = stops.find((s) => s.id === input.pickupTripStopId);
    const dr = stops.find((s) => s.id === input.dropoffTripStopId);
    if (!pu || pu.stop_type !== 'pickup') throw E.validation([{ field: 'pickup_trip_stop_id', message: 'Điểm đón không hợp lệ' }]);
    if (!dr || dr.stop_type !== 'dropoff') throw E.validation([{ field: 'dropoff_trip_stop_id', message: 'Điểm trả không hợp lệ' }]);
    if (pu.stop_order >= dr.stop_order) throw E.validation([{ field: 'dropoff_trip_stop_id', message: 'Điểm trả phải sau điểm đón' }]);

    const total = trip.base_price * ids.length; // luôn tính lại ở backend
    const bookingCode = await newBookingCode(client);
    const c = input.contact;
    const bk = await db.one(
      `INSERT INTO bookings (booking_code, user_id, trip_id, contact_name, contact_email, contact_phone,
                             pickup_trip_stop_id, dropoff_trip_stop_id, total_amount, status, expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'pending', now() + make_interval(mins => $10))
       RETURNING id, expires_at`,
      [bookingCode, input.userId || null, trip.id, c.name, c.email, c.phone, pu.id, dr.id, total, HOLD_MIN()],
      client
    );
    const token = input.holdToken || codes.holdToken();
    await db.query(
      `UPDATE trip_seats SET status='held', hold_token=$2, held_until=$3, held_by_user_id=$4, booking_id=$5 WHERE id = ANY($1)`,
      [ids, token, bk.expires_at, input.userId || null, bk.id],
      client
    );
    const byId = new Map((input.passengers || []).map((p) => [Number(p.trip_seat_id), p]));
    for (const id of ids) {
      const p = byId.get(id) || {};
      await db.query(
        `INSERT INTO booking_items (booking_id, trip_seat_id, passenger_name, passenger_phone, price) VALUES ($1,$2,$3,$4,$5)`,
        [bk.id, id, p.name || c.name, p.phone || null, trip.base_price],
        client
      );
    }
    return bookingCode;
  });
  return getBookingByCode(code);
}

/* ------------------------------------------------------------------ *
 * Đọc đơn
 * ------------------------------------------------------------------ */
async function getBookingByCode(code, client) {
  const bk = await db.one(`SELECT * FROM bookings WHERE booking_code = $1`, [String(code || '').toUpperCase()], client);
  if (!bk) return null;
  return hydrate(bk, client);
}

async function hydrate(bk, client) {
  const [items, payments, trip] = await Promise.all([
    db.many(
      `SELECT bi.id, bi.trip_seat_id, bi.passenger_name, bi.passenger_phone, bi.price, s.seat_number, s.floor,
              tk.ticket_code, tk.status AS ticket_status
         FROM booking_items bi
         JOIN trip_seats ts ON ts.id = bi.trip_seat_id
         JOIN seats s ON s.id = ts.seat_id
         LEFT JOIN tickets tk ON tk.booking_item_id = bi.id
        WHERE bi.booking_id = $1
        ORDER BY s.floor, s.row_no, s.col_no, s.seat_number`,
      [bk.id],
      client
    ),
    db.many(`SELECT * FROM payments WHERE booking_id = $1 ORDER BY id DESC`, [bk.id], client),
    tripsSvc.getTripDetail(bk.trip_id, { includeDraft: true }),
  ]);
  const stops = (trip && trip.stops) || [];
  bk.items = items;
  bk.payments = payments;
  bk.payment = payments.find((p) => ['success', 'refunded'].includes(p.status)) || payments[0] || null;
  bk.trip = trip;
  bk.pickup = stops.find((s) => s.id === bk.pickup_trip_stop_id) || null;
  bk.dropoff = stops.find((s) => s.id === bk.dropoff_trip_stop_id) || null;
  bk.seat_numbers = items.map((i) => i.seat_number);
  return bk;
}

/** Quyền xem đơn: chủ đơn, admin, hoặc mã nằm trong session (đặt khách / tra cứu đúng). */
function canView(req, booking) {
  if (!booking) return false;
  if (req.user && (req.user.role === 'admin' || booking.user_id === req.user.id)) return true;
  const list = (req.session && req.session.guestBookings) || [];
  return list.includes(booking.booking_code);
}

function rememberGuestBooking(req, code) {
  if (!req.session) return;
  const list = req.session.guestBookings || [];
  if (!list.includes(code)) list.push(code);
  req.session.guestBookings = list.slice(-30);
}

const normPhone = (s) => String(s || '').replace(/[\s.\-()]/g, '').replace(/^\+84/, '0');

/** Tra cứu bằng mã + email/SĐT liên hệ. Sai bất kỳ thông tin nào → null (không lộ mã có tồn tại). */
async function lookup(code, contact) {
  const c = String(contact || '').trim();
  if (!codes.isBookingCode(code) || !c) return null;
  const bk = await db.one(`SELECT * FROM bookings WHERE booking_code = $1`, [String(code).toUpperCase()]);
  if (!bk) return null;
  const ok = c.includes('@') ? bk.contact_email.toLowerCase() === c.toLowerCase() : normPhone(bk.contact_phone) === normPhone(c);
  return ok ? bk : null;
}

/* ------------------------------------------------------------------ *
 * Thanh toán giả lập
 * ------------------------------------------------------------------ */
function simCode() {
  const d = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10).replace(/-/g, '');
  return `SIM-${d}-${codes.transactionCode().slice(4, 10)}`;
}

async function releaseSeatsOf(client, bookingId, status = 'available') {
  await db.query(`UPDATE trip_seats SET ${RESET_SEAT.replace("status='available'", `status='${status}'`)} WHERE booking_id = $1`, [bookingId], client);
}

/**
 * Xử lý kết quả thanh toán giả lập. result: 'success' | 'failed'. Idempotent với 'success'.
 * Trả { booking, idempotent }.
 */
async function confirmPayment({ code, result }) {
  if (!['success', 'failed'].includes(result)) throw E.validation([{ field: 'result', message: 'Kết quả thanh toán không hợp lệ' }]);
  const out = await db.withTransaction(async (client) => {
    const bk = await db.one(`SELECT * FROM bookings WHERE booking_code = $1 FOR UPDATE`, [String(code || '').toUpperCase()], client);
    if (!bk) throw E.notFound('Không tìm thấy đặt chỗ');
    if (bk.status === 'confirmed') {
      if (result === 'success') return { id: bk.id, idempotent: true };
      throw E.conflict('PAYMENT_ALREADY_SUCCESS', 'Đặt chỗ đã được thanh toán thành công');
    }
    if (bk.status !== 'pending') throw E.conflict('BOOKING_NOT_PAYABLE', bk.status === 'expired' ? 'Đặt chỗ đã hết hạn giữ ghế' : 'Đặt chỗ không còn ở trạng thái chờ thanh toán', { status: bk.status });

    if (new Date(bk.expires_at).getTime() <= Date.now()) {
      await db.query(`UPDATE bookings SET status='expired' WHERE id=$1`, [bk.id], client);
      await releaseSeatsOf(client, bk.id);
      return { expired: true };
    }

    if (result === 'failed') {
      await db.query(
        `INSERT INTO payments (booking_id, transaction_code, payment_method, amount, status, failure_reason)
         VALUES ($1,$2,'e_wallet',$3,'failed','Thanh toán giả lập thất bại')`,
        [bk.id, simCode(), Math.max(bk.total_amount, 1)],
        client
      );
      // Giữ booking và ghế ở trạng thái pending/held để khách có thể thử lại
      // trong thời gian giữ chỗ; expireDueHolds sẽ giải phóng khi hết hạn.
      return { id: bk.id, failed: true };
    }

    await db.query(
      `INSERT INTO payments (booking_id, transaction_code, payment_method, amount, status, paid_at)
       VALUES ($1,$2,'e_wallet',$3,'success', now())`,
      [bk.id, simCode(), Math.max(bk.total_amount, 1)],
      client
    );
    const n = await db.query(
      `UPDATE trip_seats SET status='booked', hold_token=NULL, held_until=NULL, held_by_user_id=NULL
        WHERE booking_id = $1 AND status = 'held'`,
      [bk.id],
      client
    );
    const need = (await db.one(`SELECT count(*)::int AS n FROM booking_items WHERE booking_id = $1`, [bk.id], client)).n;
    if (n.rowCount !== need) throw E.conflict('SEAT_UNAVAILABLE', 'Ghế không còn được giữ cho đơn này, vui lòng đặt lại');
    await db.query(`UPDATE bookings SET status='confirmed', expires_at=NULL WHERE id=$1`, [bk.id], client);
    const t = ticketsSvc();
    if (t && t.issueTickets) await t.issueTickets(client, bk.id);
    return { id: bk.id, confirmed: true };
  });

  if (out.expired) throw E.unprocessable('BOOKING_EXPIRED', 'Đặt chỗ đã hết hạn giữ ghế. Vui lòng chọn ghế và đặt lại.');
  const booking = await db.one(`SELECT booking_code FROM bookings WHERE id = $1`, [out.id]).then((r) => getBookingByCode(r.booking_code));
  if (out.confirmed) notifyConfirmed(booking).catch((e) => console.error('[bookings] gửi email thất bại:', e.message));
  return { booking, idempotent: !!out.idempotent, failed: !!out.failed };
}

async function notifyConfirmed(booking) {
  const t = ticketsSvc();
  if (t && t.sendTicketEmail) return t.sendTicketEmail(booking.id);
  const tr = booking.trip;
  const url = `${config.baseUrl}/bookings/${booking.booking_code}`;
  const html = layout(
    'Xác nhận đặt chỗ',
    `<p>Xin chào ${esc(booking.contact_name)},</p>
     <p>Đặt chỗ <strong>${booking.booking_code}</strong> đã được xác nhận.</p>
     <p>${esc(tr.route_name)} · khởi hành ${fmtDateTime(tr.departure_at)}<br>Ghế: ${booking.seat_numbers.join(', ')} · Tổng: ${fmtMoney(booking.total_amount)}</p>
     <p><a href="${url}">Xem chi tiết đặt chỗ</a> (tra cứu bằng mã đặt chỗ và email/SĐT liên hệ).</p>`
  );
  await sendMail({ to: booking.contact_email, subject: `Xác nhận đặt chỗ ${booking.booking_code}`, html, bookingId: booking.id, type: 'other' });
}

/* ------------------------------------------------------------------ *
 * Hủy vé & hoàn tiền
 * ------------------------------------------------------------------ */
async function getRules(client) {
  const cat = optional('../catalog/catalog.service');
  if (cat && cat.getCancellationRules) return cat.getCancellationRules();
  return db.many(`SELECT min_hours_before_departure, refund_percent FROM cancellation_rules WHERE is_active ORDER BY min_hours_before_departure DESC`, [], client);
}

function percentFor(rules, hours) {
  const r = [...rules].filter((x) => x.min_hours_before_departure <= hours).sort((a, b) => b.min_hours_before_departure - a.min_hours_before_departure)[0];
  return r ? r.refund_percent : 0;
}

/** Số tiền hoàn dự kiến nếu hủy NGAY BÂY GIỜ. */
async function refundPreview(booking, client) {
  const rules = await getRules(client);
  const hours = (new Date(booking.trip ? booking.trip.departure_at : booking.departure_at).getTime() - Date.now()) / 3600e3;
  const paid = booking.status === 'confirmed' ? booking.total_amount : 0;
  const percent = paid ? percentFor(rules, hours) : 0;
  const refund = Math.floor((paid * percent) / 100);
  return { rules, hours_before: hours, paid, percent, refund, fee: paid - refund, requested_at: new Date() };
}

/** Lý do không thể hủy (null nếu được). */
async function cancelBlocker(booking, client) {
  if (booking.status === 'cancelled') return ['BOOKING_ALREADY_CANCELLED', 'Đặt chỗ đã được hủy trước đó'];
  if (booking.status === 'expired') return ['BOOKING_NOT_CANCELLABLE', 'Đặt chỗ đã hết hạn, không cần hủy'];
  const dep = booking.trip ? booking.trip.departure_at : booking.departure_at;
  const tstatus = booking.trip ? booking.trip.status : booking.trip_status;
  if (['departed', 'completed'].includes(tstatus) || new Date(dep).getTime() <= Date.now()) return ['CANNOT_CANCEL_DEPARTED', 'Chuyến đã xuất bến, không thể hủy vé'];
  const ci = await db.one(
    `SELECT 1 FROM tickets t JOIN booking_items bi ON bi.id = t.booking_item_id WHERE bi.booking_id = $1 AND t.status = 'checked_in' LIMIT 1`,
    [booking.id],
    client
  );
  if (ci) return ['CANNOT_CANCEL_CHECKED_IN', 'Vé đã check-in, không thể hủy'];
  return null;
}

async function cancelBooking({ code, reason = 'Khách yêu cầu hủy vé' }) {
  const out = await db.withTransaction(async (client) => {
    const row = await db.one(`SELECT id FROM bookings WHERE booking_code = $1`, [String(code || '').toUpperCase()], client);
    if (!row) throw E.notFound('Không tìm thấy đặt chỗ');
    await db.query(`SELECT 1 FROM bookings WHERE id = $1 FOR UPDATE`, [row.id], client);
    const bk = await hydrate(await db.one(`SELECT * FROM bookings WHERE id = $1`, [row.id], client), client);
    const block = await cancelBlocker(bk, client);
    if (block) throw E.unprocessable(block[0], block[1]);
    const pv = await refundPreview(bk, client);
    await db.query(
      `UPDATE bookings SET status='cancelled', cancelled_at=now(), cancel_reason=$2, refund_amount=$3, expires_at=NULL WHERE id=$1`,
      [bk.id, String(reason).slice(0, 255), pv.refund],
      client
    );
    if (bk.status === 'confirmed' && pv.refund > 0) {
      await db.query(`UPDATE payments SET status='refunded', refunded_amount=$2, refunded_at=now() WHERE booking_id=$1 AND status='success'`, [bk.id, pv.refund], client);
    }
    await releaseSeatsOf(client, bk.id);
    await cancelTicketsOf(client, bk.id);
    return { id: bk.id, percent: pv.percent };
  });
  const booking = await db.one(`SELECT booking_code FROM bookings WHERE id = $1`, [out.id]).then((r) => getBookingByCode(r.booking_code));
  booking.refund_percent = out.percent;
  return booking;
}

async function cancelTicketsOf(client, bookingId) {
  const t = ticketsSvc();
  if (t && t.cancelTickets) return t.cancelTickets(client, bookingId);
  await db.query(
    `UPDATE tickets SET status='cancelled', cancelled_at=now()
      WHERE booking_item_id IN (SELECT id FROM booking_items WHERE booking_id=$1) AND status <> 'checked_in'`,
    [bookingId],
    client
  );
}

/** Hủy hàng loạt khi chuyến bị hủy: hoàn 100%. Ghế chuyển 'unavailable'. */
async function cancelBookingsOfTrip(client, tripId, reason) {
  const list = await db.many(`SELECT id, status, total_amount FROM bookings WHERE trip_id = $1 AND status IN ('pending','confirmed') ORDER BY id FOR UPDATE`, [tripId], client);
  for (const b of list) {
    const refund = b.status === 'confirmed' ? b.total_amount : 0;
    await db.query(`UPDATE bookings SET status='cancelled', cancelled_at=now(), cancel_reason=$2, refund_amount=$3, expires_at=NULL WHERE id=$1`, [b.id, String(reason || 'Chuyến xe bị hủy').slice(0, 255), refund], client);
    if (refund > 0) await db.query(`UPDATE payments SET status='refunded', refunded_amount=amount, refunded_at=now() WHERE booking_id=$1 AND status='success'`, [b.id], client);
    await releaseSeatsOf(client, b.id, 'unavailable');
    await cancelTicketsOf(client, b.id);
  }
  return list.length;
}

/* ------------------------------------------------------------------ *
 * Danh sách (tài khoản / quản trị)
 * ------------------------------------------------------------------ */
const LIST_SELECT = `
  SELECT b.id, b.booking_code, b.status, b.total_amount, b.refund_amount, b.created_at, b.expires_at,
         b.contact_name, b.contact_email, b.contact_phone,
         t.departure_at, t.status AS trip_status, r.name AS route_name,
         (SELECT string_agg(s.seat_number, ', ' ORDER BY s.floor, s.row_no, s.col_no) FROM booking_items bi JOIN trip_seats ts ON ts.id = bi.trip_seat_id JOIN seats s ON s.id = ts.seat_id WHERE bi.booking_id = b.id) AS seats
    FROM bookings b JOIN trips t ON t.id = b.trip_id JOIN routes r ON r.id = t.route_id`;

async function listBookings({ userId = null, q = '', status = '', page = 1, limit = 10 }) {
  const where = [];
  const p = [];
  if (userId) { p.push(userId); where.push(`b.user_id = $${p.length}`); }
  if (status && ['pending', 'confirmed', 'cancelled', 'expired'].includes(status)) { p.push(status); where.push(`b.status = $${p.length}`); }
  if (q) {
    p.push(`%${String(q).trim().toLowerCase().replace(/[%_]/g, '')}%`);
    where.push(`(lower(b.booking_code) LIKE $${p.length} OR lower(b.contact_email) LIKE $${p.length} OR b.contact_phone LIKE $${p.length} OR lower(b.contact_name) LIKE $${p.length})`);
  }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = (await db.one(`SELECT count(*)::int AS n FROM bookings b ${w}`, p)).n;
  const items = await db.many(`${LIST_SELECT} ${w} ORDER BY b.created_at DESC, b.id DESC LIMIT ${Number(limit)} OFFSET ${(Number(page) - 1) * Number(limit)}`, p);
  return { items, total };
}

module.exports = {
  generateTripSeats, countAvailableSeats, getSeatMap, expireDueHolds,
  holdSeats, releaseHold, quote, createBooking,
  getBookingByCode, canView, rememberGuestBooking, lookup, normPhone,
  confirmPayment, refundPreview, cancelBlocker, cancelBooking, cancelBookingsOfTrip,
  listBookings,
};
