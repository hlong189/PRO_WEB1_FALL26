'use strict';
// Kiểm thử nghiệp vụ đặt chỗ (cần PostgreSQL đã migrate + seed). Chạy: node --test tests/bookings.test.js
process.env.RATE_LIMIT_DISABLED = 'true';
const test = require('node:test');
const assert = require('node:assert/strict');
const db = require('../src/config/db');
const svc = require('../src/modules/bookings/bookings.service');

const created = [];
let trip, seats, pickup, dropoff;
const contact = { name: 'Test Khách', email: 'test.tv4@example.com', phone: '0900000000' };

async function mk(seatIds, extra = {}) {
  const bk = await svc.createBooking({ tripId: trip.id, tripSeatIds: seatIds, contact, passengers: [], pickupTripStopId: pickup, dropoffTripStopId: dropoff, ...extra });
  created.push(bk.id);
  return bk;
}
const seatRow = (id) => db.one('SELECT status, booking_id, hold_token FROM trip_seats WHERE id=$1', [id]);

test.before(async () => {
  trip = await db.one(`SELECT t.id, t.base_price FROM trips t WHERE status='active' AND departure_at > now() + interval '3 days'
    AND (SELECT count(*) FROM trip_seats WHERE trip_id=t.id AND status='available') >= 12 ORDER BY departure_at LIMIT 1`);
  assert.ok(trip, 'cần có chuyến active còn ghế (chạy seed)');
  seats = (await db.many(`SELECT id FROM trip_seats WHERE trip_id=$1 AND status='available' ORDER BY id LIMIT 12`, [trip.id])).map((r) => r.id);
  pickup = (await db.one(`SELECT id FROM trip_stops WHERE trip_id=$1 AND stop_type='pickup' ORDER BY stop_order LIMIT 1`, [trip.id])).id;
  dropoff = (await db.one(`SELECT id FROM trip_stops WHERE trip_id=$1 AND stop_type='dropoff' ORDER BY stop_order DESC LIMIT 1`, [trip.id])).id;
});

test.after(async () => {
  if (created.length) {
    await db.query(`UPDATE trip_seats SET status='available', hold_token=NULL, held_until=NULL, held_by_user_id=NULL, booking_id=NULL WHERE booking_id = ANY($1)`, [created]);
    await db.query(`DELETE FROM tickets WHERE booking_item_id IN (SELECT id FROM booking_items WHERE booking_id = ANY($1))`, [created]);
    await db.query(`DELETE FROM payments WHERE booking_id = ANY($1)`, [created]);
    await db.query(`DELETE FROM booking_items WHERE booking_id = ANY($1)`, [created]);
    await db.query(`DELETE FROM bookings WHERE id = ANY($1)`, [created]);
  }
  await db.query(`UPDATE trip_seats SET status='available', hold_token=NULL, held_until=NULL, booking_id=NULL WHERE id = ANY($1) AND booking_id IS NULL`, [seats]);
  await db.pool.end();
});

test('tạo đơn: pending, giữ ghế 10 phút, giá tính ở backend', async () => {
  const bk = await mk([seats[0], seats[1]]);
  assert.equal(bk.status, 'pending');
  assert.equal(bk.total_amount, trip.base_price * 2);
  assert.equal((await seatRow(seats[0])).status, 'held');
  const mins = (new Date(bk.expires_at) - Date.now()) / 60000;
  assert.ok(mins > 9 && mins <= 10.1);
});

test('chống đặt trùng: 2 yêu cầu song song cùng 1 ghế → chỉ 1 thành công', async () => {
  const results = await Promise.allSettled([mk([seats[2]]), mk([seats[2]]), mk([seats[2]]), mk([seats[2]])]);
  const ok = results.filter((r) => r.status === 'fulfilled');
  const bad = results.filter((r) => r.status === 'rejected');
  assert.equal(ok.length, 1);
  assert.equal(bad.length, 3);
  assert.ok(bad.every((r) => r.reason.code === 'SEAT_UNAVAILABLE' && r.reason.status === 409));
  const n = await db.one(`SELECT count(*)::int AS n FROM booking_items bi JOIN bookings b ON b.id=bi.booking_id WHERE bi.trip_seat_id=$1 AND b.status='pending'`, [seats[2]]);
  assert.equal(n.n, 1);
});

test('giới hạn số ghế và điểm đón/trả hợp lệ', async () => {
  await assert.rejects(mk(seats.slice(3, 9)), (e) => e.code === 'SEAT_LIMIT_EXCEEDED');
  await assert.rejects(svc.createBooking({ tripId: trip.id, tripSeatIds: [seats[3]], contact, passengers: [], pickupTripStopId: dropoff, dropoffTripStopId: pickup }), (e) => e.code === 'VALIDATION_ERROR');
});

test('thanh toán thành công: ghế booked, idempotent, không tạo 2 payment success', async () => {
  const bk = await mk([seats[3]]);
  const [a, b] = await Promise.all([svc.confirmPayment({ code: bk.booking_code, result: 'success' }), svc.confirmPayment({ code: bk.booking_code, result: 'success' })]);
  assert.equal(a.booking.status, 'confirmed');
  assert.equal(b.booking.status, 'confirmed');
  assert.equal([a, b].filter((x) => x.idempotent).length, 1);
  const p = await db.one(`SELECT count(*)::int AS n FROM payments WHERE booking_id=$1 AND status='success'`, [bk.id]);
  assert.equal(p.n, 1);
  const s = await seatRow(seats[3]);
  assert.equal(s.status, 'booked'); assert.equal(s.hold_token, null);
  await assert.rejects(svc.confirmPayment({ code: bk.booking_code, result: 'failed' }), (e) => e.code === 'PAYMENT_ALREADY_SUCCESS');
});

test('thanh toán thất bại: đơn vẫn pending, ghế còn giữ và có thể thanh toán lại', async () => {
  const bk = await mk([seats[4]]);
  const r = await svc.confirmPayment({ code: bk.booking_code, result: 'failed' });
  assert.equal(r.booking.status, 'pending');
  assert.equal((await seatRow(seats[4])).status, 'held');
  const retry = await svc.confirmPayment({ code: bk.booking_code, result: 'success' });
  assert.equal(retry.booking.status, 'confirmed');
  assert.equal((await seatRow(seats[4])).status, 'booked');
});

test('hết hạn giữ: job nhả ghế, đơn expired, không thể thanh toán', async () => {
  const bk = await mk([seats[5]]);
  await db.query(`UPDATE bookings SET expires_at = now() - interval '1 minute' WHERE id=$1`, [bk.id]);
  await db.query(`UPDATE trip_seats SET held_until = now() - interval '1 minute' WHERE booking_id=$1`, [bk.id]);
  const map = await svc.getSeatMap(trip.id);
  assert.equal(map.seats.find((s) => s.seat_id && s.trip_seat_id === seats[5]).status, 'available', 'giữ hết hạn tính là trống');
  const r = await svc.expireDueHolds();
  assert.ok(r.expired_bookings >= 1);
  assert.equal((await svc.getBookingByCode(bk.booking_code)).status, 'expired');
  assert.equal((await seatRow(seats[5])).status, 'available');
  await assert.rejects(svc.confirmPayment({ code: bk.booking_code, result: 'success' }), (e) => e.code === 'BOOKING_NOT_PAYABLE');
});

test('thanh toán sau khi quá hạn (job chưa chạy) bị từ chối và nhả ghế', async () => {
  const bk = await mk([seats[6]]);
  await db.query(`UPDATE bookings SET expires_at = now() - interval '1 second' WHERE id=$1`, [bk.id]);
  await assert.rejects(svc.confirmPayment({ code: bk.booking_code, result: 'success' }), (e) => e.code === 'BOOKING_EXPIRED');
  assert.equal((await svc.getBookingByCode(bk.booking_code)).status, 'expired');
  assert.equal((await seatRow(seats[6])).status, 'available');
});

test('hold API: giữ riêng, đơn dùng lại token, nhả ghế', async () => {
  const h = await svc.holdSeats({ tripId: trip.id, tripSeatIds: [seats[7]] });
  assert.ok(h.hold_token);
  await assert.rejects(mk([seats[7]]), (e) => e.code === 'SEAT_UNAVAILABLE');
  const bk = await mk([seats[7]], { holdToken: h.hold_token });
  assert.equal(bk.status, 'pending');
  const h2 = await svc.holdSeats({ tripId: trip.id, tripSeatIds: [seats[8]] });
  assert.equal(await svc.releaseHold(h2.hold_token), 1);
  assert.equal((await seatRow(seats[8])).status, 'available');
});

test('tra cứu: đúng mã + email/SĐT mới khớp, sai thì null', async () => {
  const bk = await mk([seats[9]]);
  assert.ok(await svc.lookup(bk.booking_code.toLowerCase(), contact.email.toUpperCase()));
  assert.ok(await svc.lookup(bk.booking_code, '0900 000 000'));
  assert.equal(await svc.lookup(bk.booking_code, 'khac@example.com'), null);
  assert.equal(await svc.lookup('ZZZZZZZZ', contact.email), null);
});

test('hủy vé: hoàn theo chính sách, ghế mở bán lại, không hủy 2 lần', async () => {
  const bk = await mk([seats[10]]);
  await svc.confirmPayment({ code: bk.booking_code, result: 'success' });
  const out = await svc.cancelBooking({ code: bk.booking_code });
  assert.equal(out.status, 'cancelled');
  assert.equal(out.refund_amount, trip.base_price); // chuyến >3 ngày → 100%
  assert.equal(out.payment.status, 'refunded');
  assert.equal((await seatRow(seats[10])).status, 'available');
  await assert.rejects(svc.cancelBooking({ code: bk.booking_code }), (e) => e.code === 'BOOKING_ALREADY_CANCELLED');
});

test('tỷ lệ hoàn 100% / 50% / 0% theo số giờ còn lại', async () => {
  const mkB = (h) => ({ status: 'confirmed', total_amount: 700000, trip: { departure_at: new Date(Date.now() + h * 3600e3) } });
  assert.equal((await svc.refundPreview(mkB(48))).refund, 700000);
  assert.equal((await svc.refundPreview(mkB(10))).refund, 350000);
  const z = await svc.refundPreview(mkB(3));
  assert.equal(z.refund, 0); assert.equal(z.fee, 700000);
});

test('không hủy được vé đã check-in', async () => {
  const bk = await mk([seats[11]]);
  await svc.confirmPayment({ code: bk.booking_code, result: 'success' });
  await db.query(`INSERT INTO tickets (ticket_code, booking_item_id, status) SELECT $1 || '-01', id, 'checked_in' FROM booking_items WHERE booking_id=$2 ON CONFLICT DO NOTHING`, [bk.booking_code, bk.id]);
  await db.query(`UPDATE tickets SET status='checked_in' WHERE booking_item_id IN (SELECT id FROM booking_items WHERE booking_id=$1)`, [bk.id]);
  await assert.rejects(svc.cancelBooking({ code: bk.booking_code }), (e) => e.code === 'CANNOT_CANCEL_CHECKED_IN');
});
