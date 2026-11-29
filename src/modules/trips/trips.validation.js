'use strict';
const { Joi, parse, parseOrThrow } = require('../../utils/validation');
const { parseInputLocal } = require('../../utils/datetime');
const { parseMoney } = require('../../utils/money');

/** Ô datetime-local (giờ VN) hoặc ISO có offset → Date. */
const dateField = (label) =>
  Joi.any()
    .custom((v, helpers) => {
      if (v instanceof Date) return v;
      const d = parseInputLocal(v) || (typeof v === 'string' && /Z|[+-]\d{2}:\d{2}$/.test(v) ? new Date(v) : null);
      if (!d || Number.isNaN(d.getTime())) return helpers.error('date.base');
      return d;
    })
    .required()
    .label(label)
    .messages({ 'any.required': `${label} là bắt buộc`, 'date.base': `${label} không hợp lệ` });

const toArray = (v) => (v === undefined || v === null || v === '' ? [] : Array.isArray(v) ? v : typeof v === 'object' ? Object.keys(v).sort((a, b) => a - b).map((k) => v[k]) : [v]);

const stopSchema = Joi.object({
  stop_id: Joi.number().integer().positive().required().label('Điểm dừng'),
  stop_type: Joi.string().valid('pickup', 'rest', 'dropoff').required().label('Vai trò'),
  scheduled_at: Joi.any().custom((v, h) => {
    if (v === undefined || v === null || v === '') return null;
    const d = parseInputLocal(v);
    return d || h.error('date.base');
  }).label('Thời gian'),
  rest_minutes: Joi.any().custom((v) => {
    const n = parseInt(v, 10);
    return Number.isFinite(n) && n > 0 ? n : null;
  }),
});

const tripSchema = Joi.object({
  route_id: Joi.number().integer().positive().required().label('Tuyến đường'),
  bus_id: Joi.number().integer().positive().required().label('Xe phục vụ'),
  departure_at: dateField('Giờ khởi hành'),
  arrival_at: dateField('Giờ dự kiến đến'),
  base_price: Joi.any().custom((v, h) => {
    const n = parseMoney(v);
    return Number.isFinite(n) ? n : h.error('number.base');
  }).required().label('Giá vé cơ bản'),
  stops: Joi.any().custom((v) => toArray(v)).default([]),
  staff_ids: Joi.any().custom((v) => toArray(v).map(Number).filter((n) => Number.isInteger(n) && n > 0)).default([]),
});

/** Kiểm tra form tạo/sửa chuyến. Trả { value, fieldErrors } (không ném lỗi, để render lại form). */
function parseTripForm(body) {
  const r = parse(tripSchema, body);
  if (r.errors.length) return { value: null, errors: r.errors, fieldErrors: r.fieldErrors };
  const v = r.value;
  const errors = [];
  if (v.arrival_at <= v.departure_at) errors.push({ field: 'arrival_at', message: 'Giờ đến phải sau giờ khởi hành' });
  // BUG FIX: điều kiện cũ (< 0) cho phép base_price = 0 lọt qua check đầu rồi mới bắt ở else-if,
  // dẫn đến message lỗi đầu "phải từ 0 đến 100tr" nhưng 0 thực sự không hợp lệ.
  // Gộp lại: bất kỳ giá trị <= 0 hoặc > 100.000.000 đều là lỗi.
  if (v.base_price <= 0 || v.base_price > 100000000) errors.push({ field: 'base_price', message: 'Giá vé phải lớn hơn 0 và không vượt quá 100.000.000 đ' });
  const stops = [];
  v.stops.forEach((s, i) => {
    const sr = parse(stopSchema, s);
    if (sr.errors.length) sr.errors.forEach((e) => errors.push({ field: `stops.${i}.${e.field}`, message: e.message }));
    else {
      if (sr.value.scheduled_at && (sr.value.scheduled_at < v.departure_at || sr.value.scheduled_at > v.arrival_at)) {
        errors.push({ field: `stops.${i}.scheduled_at`, message: 'Thời gian điểm dừng phải nằm trong khoảng chạy của chuyến' });
      }
      stops.push(sr.value);
    }
  });
  v.stops = stops;
  v.staff_ids = [...new Set(v.staff_ids)];
  if (errors.length) {
    const fieldErrors = {};
    errors.forEach((e) => { if (!fieldErrors[e.field]) fieldErrors[e.field] = e.message; });
    return { value: v, errors, fieldErrors };
  }
  return { value: v, errors: [], fieldErrors: {} };
}

/** JSON body của API quản trị: nhận ISO có offset. */
const apiTripSchema = tripSchema;

module.exports = { parseTripForm, tripSchema, apiTripSchema, parseOrThrow, parse, toArray };
