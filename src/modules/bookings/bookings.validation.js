'use strict';
const { Joi, phone, email } = require('../../utils/validation');

const bookingCodeField = Joi.string().trim().uppercase().pattern(/^[A-HJ-NP-Z2-9]{8}$/).label('Mã đặt chỗ');
const idList = (label) => Joi.array().items(Joi.number().integer().positive()).min(1).max(20).label(label);

const stripPhone = (v) => (typeof v === 'string' ? v.replace(/[\s.\-()]/g, '') : v);

const passenger = Joi.object({
  trip_seat_id: Joi.number().integer().positive().required(),
  name: Joi.string().trim().min(2).max(150).required().label('Họ và tên hành khách'),
  phone: Joi.string().allow('', null).custom((v, h) => {
    const s = stripPhone(v);
    return s === '' || /^(0|\+84)\d{8,10}$/.test(s) ? s : h.error('string.pattern.base');
  }).label('Số điện thoại hành khách'),
});

/** Dùng cho API JSON. */
const createBooking = Joi.object({
  trip_id: Joi.number().integer().positive().required().label('Chuyến xe'),
  seat_ids: idList('Ghế'),
  contact: Joi.object({
    name: Joi.string().trim().min(2).max(150).required().label('Họ và tên'),
    email: email().required(),
    phone: phone().custom((v) => stripPhone(v)).required(),
  }).required().label('Thông tin liên hệ'),
  passengers: Joi.array().items(passenger).max(20).default([]),
  pickup_trip_stop_id: Joi.number().integer().positive().required().label('Điểm đón'),
  dropoff_trip_stop_id: Joi.number().integer().positive().required().label('Điểm trả'),
  hold_token: Joi.string().uuid().allow(null, ''),
});

const holdSeats = Joi.object({ seat_ids: idList('Ghế') });
const release = Joi.object({ hold_token: Joi.string().uuid().allow(null, '') });
const quote = Joi.object({ trip_id: Joi.number().integer().positive().required(), seat_ids: Joi.array().items(Joi.number().integer().positive()).max(20).default([]) });
const lookup = Joi.object({
  booking_code: bookingCodeField.required(),
  contact: Joi.string().trim().min(5).max(255).required().label('Email hoặc số điện thoại'),
});
const simulate = Joi.object({ booking_code: bookingCodeField.required(), result: Joi.string().valid('success', 'failed').required().label('Kết quả thanh toán') });
const cancel = Joi.object({ reason: Joi.string().trim().max(255).allow('', null) });

/** Form checkout SSR: chuyển form phẳng → cùng cấu trúc với API. */
function fromForm(body, tripSeatIds, user) {
  const same = body.same_as_contact === 'on' || body.same_as_contact === '1';
  const pax = body.passengers || {};
  const contact = { name: body.contact_name, email: body.contact_email, phone: stripPhone(body.contact_phone) };
  const passengers = tripSeatIds.map((id, i) => {
    const p = pax['s' + id] || {}; // khóa 's<id>' tránh qs gộp chỉ số số thành mảng
    if (i === 0 && same) return { trip_seat_id: id, name: contact.name, phone: contact.phone };
    return { trip_seat_id: id, name: p.name, phone: p.phone };
  });
  void user;
  return {
    trip_id: body.trip_id,
    seat_ids: tripSeatIds,
    contact,
    passengers,
    pickup_trip_stop_id: body.pickup_trip_stop_id,
    dropoff_trip_stop_id: body.dropoff_trip_stop_id,
  };
}

module.exports = { createBooking, holdSeats, release, quote, lookup, simulate, cancel, fromForm, bookingCodeField, stripPhone };
