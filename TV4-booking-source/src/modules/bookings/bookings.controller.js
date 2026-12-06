'use strict';
const svc = require('./bookings.service');
const v = require('./bookings.validation');
const tripsSvc = require('../trips/trips.service');
const db = require('../../config/db');
const config = require('../../config/env');
const { E, AppError } = require('../../utils/errors');
const { parse, parseOrThrow } = require('../../utils/validation');
const { sendSuccess, sendCreated, sendPage, parsePaging, wrap } = require('../../utils/response');

/* ------------------------------ helpers ------------------------------ */
async function loadViewable(req, code, { allowLazyExpire = true } = {}) {
  if (allowLazyExpire) await svc.expireDueHolds().catch(() => {});
  const bk = await svc.getBookingByCode(code);
  if (!bk) throw E.notFound('Không tìm thấy đặt chỗ');
  if (!svc.canView(req, bk)) return { bk: null, denied: true };
  return { bk };
}
/** Khách chưa xác minh → trang tra cứu (không tiết lộ đơn có tồn tại hay không). */
function toLookup(req, res, code) {
  req.flash && req.flash('info', 'Vui lòng nhập mã đặt chỗ và email/SĐT liên hệ để xem đặt chỗ.');
  return res.redirect(`/bookings/lookup?code=${encodeURIComponent(code || '')}`);
}
const parseSeatsParam = (s) => [...new Set(String(s || '').split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, config.seatMaxPerBooking + 5);
const stepsFor = (bk) => (bk.status === 'confirmed' ? 4 : 3);

/* ------------------------------ trang chọn ghế ------------------------------ */
const seatsPage = wrap(async (req, res) => {
  const trip = await tripsSvc.getTripDetail(req.params.id, { includeDraft: req.user && req.user.role === 'admin' });
  if (!trip) throw E.notFound('Không tìm thấy chuyến xe');
  res.renderMain('bookings/seats', { title: 'Chọn chỗ ngồi', navActive: 'search', trip, stops: trip.stops, bookable: tripsSvc.isTripBookable(trip) });
});

/* ------------------------------ checkout ------------------------------ */
async function checkoutContext(tripId, seatIds) {
  const trip = await tripsSvc.getTripDetail(tripId);
  if (!trip) throw E.notFound('Không tìm thấy chuyến xe');
  const map = await svc.getSeatMap(trip.id);
  const chosen = seatIds.map((id) => map.seats.find((s) => s.trip_seat_id === id)).filter(Boolean);
  const unavailable = chosen.filter((s) => s.status !== 'available').map((s) => s.seat_number);
  const q = await svc.quote(trip.id, chosen.map((s) => s.trip_seat_id));
  const sorted = chosen.sort((a, b) => a.floor - b.floor || a.row_no - b.row_no || a.col_no - b.col_no);
  return { trip, stops: trip.stops, chosen: sorted, quote: q, unavailable, bookable: tripsSvc.isTripBookable(trip), invalid: chosen.length !== seatIds.length };
}

const checkoutPage = wrap(async (req, res) => {
  const tripId = Number(req.query.trip);
  const seatIds = parseSeatsParam(req.query.seats);
  if (!Number.isInteger(tripId) || !seatIds.length) return res.flashRedirect(tripId ? `/trips/${tripId}#seat-picker` : '/search', 'info', 'Vui lòng chọn ít nhất 1 ghế để tiếp tục.');
  if (seatIds.length > config.seatMaxPerBooking) return res.flashRedirect(`/trips/${tripId}#seat-picker`, 'warning', `Chỉ được chọn tối đa ${config.seatMaxPerBooking} ghế mỗi đơn.`);
  const ctx = await checkoutContext(tripId, seatIds);
  const u = req.user;
  res.renderMain('bookings/checkout', {
    title: 'Thông tin hành khách', navActive: 'search', ...ctx,
    old: { contact_name: u ? u.full_name : '', contact_email: u ? u.email : '', contact_phone: u ? u.phone || '' : '', same_as_contact: 'on' },
  });
});

const checkoutSubmit = wrap(async (req, res) => {
  const tripId = Number(req.body.trip_id);
  const seatIds = parseSeatsParam(req.body.seats);
  const ctx = await checkoutContext(tripId, seatIds);
  const render = (status, extra) => res.status(status).renderMain('bookings/checkout', { title: 'Thông tin hành khách', navActive: 'search', ...ctx, old: req.body, ...extra });

  if (!seatIds.length || ctx.invalid) return res.flashRedirect(`/trips/${tripId}#seat-picker`, 'warning', 'Ghế đã chọn không hợp lệ, vui lòng chọn lại.');
  const form = v.fromForm(req.body, ctx.chosen.map((s) => s.trip_seat_id), req.user);
  const r = parse(v.createBooking, form);
  const errors = {};
  r.errors.forEach((e) => {
    const f = e.field;
    let key = f;
    if (f.startsWith('contact.')) key = `contact_${f.slice(8)}`;
    else if (f.startsWith('passengers.')) { const i = Number(f.split('.')[1]); key = `passengers_${ctx.chosen[i] && ctx.chosen[i].trip_seat_id}_${f.split('.')[2]}`; }
    if (!errors[key]) errors[key] = e.message;
  });
  if (req.body.agree !== 'on') errors.agree = 'Bạn cần đồng ý với Điều khoản đặt vé và Chính sách hủy vé';
  if (Object.keys(errors).length) return render(400, { errors });
  if (!ctx.bookable) return render(409, { stateError: 'TRIP_NOT_BOOKABLE' });
  const hold = req.session.hold && req.session.hold.tripId === tripId ? req.session.hold.holdToken : null;
  try {
    const bk = await svc.createBooking({
      tripId, tripSeatIds: seatIds, contact: r.value.contact, passengers: r.value.passengers,
      pickupTripStopId: r.value.pickup_trip_stop_id, dropoffTripStopId: r.value.dropoff_trip_stop_id,
      userId: req.user ? req.user.id : null, holdToken: hold,
    });
    if (!req.user) svc.rememberGuestBooking(req, bk.booking_code);
    delete req.session.hold;
    return res.redirect(`/bookings/${bk.booking_code}/pay`);
  } catch (e) {
    if (e instanceof AppError && e.code === 'SEAT_UNAVAILABLE') {
      const fresh = await checkoutContext(tripId, seatIds);
      return res.status(409).renderMain('bookings/checkout', { title: 'Ghế không còn trống', navActive: 'search', ...fresh, old: req.body, stateError: 'SEAT_UNAVAILABLE', conflictSeats: (e.data && e.data.seats) || fresh.unavailable });
    }
    throw e;
  }
});

/* ------------------------------ tra cứu ------------------------------ */
const lookupPage = (req, res) => {
  res.renderMain('bookings/lookup', { title: 'Tra cứu đặt chỗ', navActive: 'lookup', old: { booking_code: String(req.query.code || '').toUpperCase().slice(0, 8), contact: '' }, notFound: false });
};

const lookupSubmit = wrap(async (req, res) => {
  const r = parse(v.lookup, req.body);
  const old = { booking_code: String(req.body.booking_code || '').trim().toUpperCase(), contact: req.body.contact || '' };
  if (r.errors.length) {
    const errors = {};
    r.errors.forEach((e) => { const k = e.field === 'booking_code' ? 'booking_code' : 'contact'; if (!errors[k]) errors[k] = e.message; });
    return res.status(400).renderMain('bookings/lookup', { title: 'Tra cứu đặt chỗ', navActive: 'lookup', old, errors, notFound: false });
  }
  const bk = await svc.lookup(r.value.booking_code, r.value.contact);
  if (!bk) return res.status(404).renderMain('bookings/lookup', { title: 'Tra cứu đặt chỗ', navActive: 'lookup', old, notFound: true });
  svc.rememberGuestBooking(req, bk.booking_code);
  res.redirect(`/bookings/${bk.booking_code}`);
});

/* ------------------------------ chi tiết / thanh toán ------------------------------ */
const detailPage = wrap(async (req, res) => {
  const { bk, denied } = await loadViewable(req, req.params.code);
  if (denied) return toLookup(req, res, req.params.code);
  const block = bk.status === 'confirmed' || bk.status === 'pending' ? await svc.cancelBlocker(bk) : ['X', ''];
  res.renderMain('bookings/detail', { title: `Đặt chỗ ${bk.booking_code}`, navActive: 'lookup', bk, cancelBlock: block, verified: true });
});

const payPage = wrap(async (req, res) => {
  const { bk, denied } = await loadViewable(req, req.params.code);
  if (denied) return toLookup(req, res, req.params.code);
  if (bk.status === 'confirmed') return res.redirect(`/bookings/${bk.booking_code}/complete`);
  if (bk.status !== 'pending') return res.redirect(`/bookings/${bk.booking_code}`);
  res.renderMain('bookings/pay', { title: 'Thanh toán đặt chỗ', navActive: 'search', bk, serverNow: Date.now() });
});

const paySubmit = wrap(async (req, res) => {
  const { bk, denied } = await loadViewable(req, req.params.code, { allowLazyExpire: false });
  if (denied) return toLookup(req, res, req.params.code);
  const result = req.body.result === 'failed' ? 'failed' : 'success';
  try {
    const out = await svc.confirmPayment({ code: bk.booking_code, result });
    if (out.failed) return res.flashRedirect(`/bookings/${bk.booking_code}`, 'error', 'Thanh toán thất bại. Đơn và ghế vẫn được giữ; bạn có thể thử thanh toán lại trước khi hết hạn.');
    return res.redirect(`/bookings/${bk.booking_code}/complete`);
  } catch (e) {
    if (e instanceof AppError && ['BOOKING_EXPIRED', 'BOOKING_NOT_PAYABLE', 'PAYMENT_ALREADY_SUCCESS', 'SEAT_UNAVAILABLE'].includes(e.code)) {
      return res.flashRedirect(`/bookings/${bk.booking_code}`, 'error', e.message);
    }
    throw e;
  }
});

const completePage = wrap(async (req, res) => {
  const { bk, denied } = await loadViewable(req, req.params.code);
  if (denied) return toLookup(req, res, req.params.code);
  if (bk.status !== 'confirmed') return res.redirect(`/bookings/${bk.booking_code}`);
  res.renderMain('bookings/complete', { title: 'Đặt vé thành công', navActive: 'search', bk });
});

/* ------------------------------ hủy vé ------------------------------ */
const cancelPage = wrap(async (req, res) => {
  const { bk, denied } = await loadViewable(req, req.params.code);
  if (denied) return toLookup(req, res, req.params.code);
  const block = await svc.cancelBlocker(bk);
  if (block) return res.status(422).renderMain('bookings/detail', { title: `Đặt chỗ ${bk.booking_code}`, navActive: 'lookup', bk, cancelBlock: block, verified: true, flashBlock: block[1] });
  const pv = await svc.refundPreview(bk);
  res.renderMain('bookings/cancel', { title: 'Xác nhận hủy vé', navActive: 'lookup', bk, pv });
});

const cancelSubmit = wrap(async (req, res) => {
  const { bk, denied } = await loadViewable(req, req.params.code);
  if (denied) return toLookup(req, res, req.params.code);
  try {
    await svc.cancelBooking({ code: bk.booking_code, reason: req.user && req.user.role === 'admin' && req.user.id !== bk.user_id ? 'Quản trị viên hủy đặt chỗ' : 'Khách yêu cầu hủy vé' });
    return res.redirect(`/bookings/${bk.booking_code}/cancelled`);
  } catch (e) {
    if (e instanceof AppError && e.status < 500) return res.flashRedirect(`/bookings/${bk.booking_code}`, 'error', e.message);
    throw e;
  }
});

const cancelledPage = wrap(async (req, res) => {
  const { bk, denied } = await loadViewable(req, req.params.code);
  if (denied) return toLookup(req, res, req.params.code);
  if (bk.status !== 'cancelled') return res.redirect(`/bookings/${bk.booking_code}`);
  res.renderMain('bookings/cancelled', { title: 'Đã hủy vé', navActive: 'lookup', bk });
});

/* ------------------------------ danh sách ------------------------------ */
const accountList = wrap(async (req, res) => {
  const { page, limit } = parsePaging(req.query, { page: 1, limit: 10 });
  const status = String(req.query.status || '');
  const { items, total } = await svc.listBookings({ userId: req.user.id, status, page, limit });
  res.renderMain('bookings/account', { title: 'Vé của tôi', items, total, pg: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) }, status });
});

const adminList = wrap(async (req, res) => {
  const { page, limit } = parsePaging(req.query, { page: 1, limit: 15 });
  const q = String(req.query.q || '').slice(0, 80);
  const status = String(req.query.status || '');
  const { items, total } = await svc.listBookings({ q, status, page, limit });
  res.renderAdmin('bookings/admin', { title: 'Quản lý đặt chỗ', adminActive: 'bookings', items, total, q, status, pg: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) } });
});

/* ================================ API ================================ */
const apiSeatMap = wrap(async (req, res) => sendSuccess(res, await svc.getSeatMap(Number(req.params.id))));

const apiHold = wrap(async (req, res) => {
  const body = parseOrThrow(v.holdSeats, req.body);
  const tripId = Number(req.params.id);
  const prev = req.session.hold && req.session.hold.tripId === tripId ? req.session.hold.holdToken : null;
  if (req.session.hold && !prev) await svc.releaseHold(req.session.hold.holdToken);
  const h = await svc.holdSeats({ tripId, tripSeatIds: body.seat_ids, userId: req.user ? req.user.id : null, holdToken: prev });
  req.session.hold = { tripId, holdToken: h.hold_token };
  sendSuccess(res, h, 'Đã giữ ghế');
});

const apiRelease = wrap(async (req, res) => {
  const token = (req.session.hold && req.session.hold.holdToken) || (req.body && req.body.hold_token);
  const n = await svc.releaseHold(token);
  delete req.session.hold;
  sendSuccess(res, { released: n }, 'Đã nhả ghế');
});

const apiQuote = wrap(async (req, res) => {
  const b = parseOrThrow(v.quote, req.body);
  sendSuccess(res, await svc.quote(b.trip_id, b.seat_ids));
});

const publicBooking = (bk) => ({
  booking_code: bk.booking_code, status: bk.status, total_amount: bk.total_amount, refund_amount: bk.refund_amount,
  expires_at: bk.expires_at, created_at: bk.created_at, cancelled_at: bk.cancelled_at, cancel_reason: bk.cancel_reason,
  contact: { name: bk.contact_name, email: bk.contact_email, phone: bk.contact_phone },
  trip: bk.trip && { id: bk.trip.id, route_name: bk.trip.route_name, departure_at: bk.trip.departure_at, arrival_at: bk.trip.arrival_at, status: bk.trip.status, operator: bk.trip.operator, bus_type: bk.trip.bus_type },
  pickup: bk.pickup && { stop_name: bk.pickup.stop_name, scheduled_at: bk.pickup.scheduled_at },
  dropoff: bk.dropoff && { stop_name: bk.dropoff.stop_name, scheduled_at: bk.dropoff.scheduled_at },
  items: bk.items.map((i) => ({ seat_number: i.seat_number, passenger_name: i.passenger_name, passenger_phone: i.passenger_phone, price: i.price, ticket_code: i.ticket_code || null })),
  payment: bk.payment && { transaction_code: bk.payment.transaction_code, status: bk.payment.status, amount: bk.payment.amount, paid_at: bk.payment.paid_at, refunded_amount: bk.payment.refunded_amount },
});

const apiCreate = wrap(async (req, res) => {
  const b = parseOrThrow(v.createBooking, req.body);
  const hold = b.hold_token || (req.session.hold && req.session.hold.tripId === b.trip_id ? req.session.hold.holdToken : null);
  const bk = await svc.createBooking({
    tripId: b.trip_id, tripSeatIds: b.seat_ids, contact: b.contact, passengers: b.passengers,
    pickupTripStopId: b.pickup_trip_stop_id, dropoffTripStopId: b.dropoff_trip_stop_id, userId: req.user ? req.user.id : null, holdToken: hold,
  });
  if (!req.user) svc.rememberGuestBooking(req, bk.booking_code);
  delete req.session.hold;
  sendCreated(res, publicBooking(bk), 'Đã tạo đặt chỗ, vui lòng thanh toán trước khi hết hạn giữ ghế');
});

const apiLookup = wrap(async (req, res) => {
  const b = parseOrThrow(v.lookup, req.body);
  const hit = await svc.lookup(b.booking_code, b.contact);
  if (!hit) throw E.notFound('Không tìm thấy đặt chỗ phù hợp. Vui lòng kiểm tra mã đặt chỗ và email/SĐT liên hệ.');
  svc.rememberGuestBooking(req, hit.booking_code);
  sendSuccess(res, publicBooking(await svc.getBookingByCode(hit.booking_code)));
});

const apiGet = wrap(async (req, res) => {
  await svc.expireDueHolds().catch(() => {});
  const bk = await svc.getBookingByCode(req.params.code);
  if (!bk || !svc.canView(req, bk)) throw E.notFound('Không tìm thấy đặt chỗ');
  sendSuccess(res, { ...publicBooking(bk), cancel_preview: bk.status === 'confirmed' ? await svc.refundPreview(bk).then((p) => ({ paid: p.paid, percent: p.percent, refund: p.refund, fee: p.fee })) : null });
});

const apiMine = wrap(async (req, res) => {
  const { page, limit } = parsePaging(req.query);
  const { items, total } = await svc.listBookings({ userId: req.user.id, status: req.query.status, page, limit });
  sendPage(res, items, { page, limit, total });
});

const apiCancel = wrap(async (req, res) => {
  const bk = await svc.getBookingByCode(req.params.code);
  if (!bk || !svc.canView(req, bk)) throw E.notFound('Không tìm thấy đặt chỗ');
  const out = await svc.cancelBooking({ code: bk.booking_code });
  sendSuccess(res, publicBooking(out), 'Đã hủy đặt chỗ');
});

const apiSimulate = wrap(async (req, res) => {
  const b = parseOrThrow(v.simulate, req.body);
  const bk = await svc.getBookingByCode(b.booking_code);
  if (!bk || !svc.canView(req, bk)) throw E.notFound('Không tìm thấy đặt chỗ');
  const out = await svc.confirmPayment({ code: b.booking_code, result: b.result });
  sendSuccess(res, { ...publicBooking(out.booking), idempotent: out.idempotent }, out.failed ? 'Thanh toán thất bại, đơn vẫn chờ thanh toán' : 'Thanh toán thành công');
});

const apiAdminList = wrap(async (req, res) => {
  const { page, limit } = parsePaging(req.query);
  const { items, total } = await svc.listBookings({ q: req.query.q, status: req.query.status, page, limit });
  sendPage(res, items, { page, limit, total });
});

module.exports = {
  seatsPage, checkoutPage, checkoutSubmit, lookupPage, lookupSubmit, detailPage, payPage, paySubmit, completePage,
  cancelPage, cancelSubmit, cancelledPage, accountList, adminList,
  apiSeatMap, apiHold, apiRelease, apiQuote, apiCreate, apiLookup, apiGet, apiMine, apiCancel, apiSimulate, apiAdminList,
};
void db;
