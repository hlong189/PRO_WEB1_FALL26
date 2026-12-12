'use strict';
/* Module payments: thanh toán giả lập (trang thanh toán + API). Logic xác nhận nằm ở bookings.service.confirmPayment. */
const svc = require('../bookings/bookings.service');
const v = require('../bookings/bookings.validation');
const { loadViewable, toLookup, publicBooking } = require('../bookings/bookings.controller').helpers;
const { E, AppError } = require('../../utils/errors');
const { parseOrThrow } = require('../../utils/validation');
const { sendSuccess, wrap } = require('../../utils/response');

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

const apiSimulate = wrap(async (req, res) => {
  const b = parseOrThrow(v.simulate, req.body);
  const bk = await svc.getBookingByCode(b.booking_code);
  if (!bk || !svc.canView(req, bk)) throw E.notFound('Không tìm thấy đặt chỗ');
  const out = await svc.confirmPayment({ code: b.booking_code, result: b.result });
  sendSuccess(res, { ...publicBooking(out.booking), idempotent: out.idempotent }, out.failed ? 'Thanh toán thất bại, đơn vẫn chờ thanh toán' : 'Thanh toán thành công');
});


module.exports = { payPage, paySubmit, apiSimulate };
