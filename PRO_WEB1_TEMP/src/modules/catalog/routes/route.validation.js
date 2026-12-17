const Joi = require('joi');

exports.routeSchema = Joi.object({
  code: Joi.string().trim().uppercase().min(2).max(30).required(),
  origin_station_id: Joi.number().integer().positive().required(),
  destination_station_id: Joi.number().integer().positive().disallow(Joi.ref('origin_station_id')).required(),
<<<<<<< HEAD
  distance_km: Joi.number().integer().positive().required(),
  estimated_duration_mins: Joi.number().integer().positive().required(),
  base_price: Joi.number().integer().positive().required(),
=======
  distance_km: Joi.number().integer().min(5).max(2500).required().messages({ 'number.min': 'Quãng đường tối thiểu 5 km', 'number.max': 'Quãng đường tối đa 2.500 km (tuyến dài nhất Bắc - Nam)', 'number.base': 'Quãng đường phải là số nguyên', 'number.integer': 'Quãng đường phải là số nguyên' }),
  estimated_duration_mins: Joi.number().integer().min(10).max(2880).required().messages({ 'number.min': 'Thời gian chạy tối thiểu 10 phút', 'number.max': 'Thời gian chạy tối đa 48 giờ (2.880 phút)', 'number.base': 'Thời gian phải là số phút', 'number.integer': 'Thời gian phải là số phút' }),
  base_price: Joi.number().integer().min(10000).max(3000000).required().messages({ 'number.min': 'Giá vé tối thiểu 10.000đ', 'number.max': 'Giá vé tối đa 3.000.000đ', 'number.base': 'Giá vé không hợp lệ' }),
>>>>>>> 440519b (Cap nhat source code moi)
  status: Joi.string().valid('active', 'inactive').default('active'),
  stops: Joi.array().items(
    Joi.object({
      stop_id: Joi.number().integer().positive().required(),
      arrival_offset_mins: Joi.number().integer().min(0).default(0),
      stop_type: Joi.string().valid('pickup', 'dropoff', 'both').default('both'),
      is_customer_selectable: Joi.boolean().default(true)
    })
  ).default([])
<<<<<<< HEAD
});
=======
}).custom((v, helpers) => {
  const hours = v.estimated_duration_mins / 60;
  const speed = v.distance_km / hours;
  if (speed > 90) return helpers.message(`Không hợp lý: ${v.distance_km} km trong ${fmt(v.estimated_duration_mins)} (~${Math.round(speed)} km/h). Xe khách chạy tối đa ~90 km/h, hãy tăng thời gian.`);
  if (speed < 20) return helpers.message(`Không hợp lý: ${v.distance_km} km mất tới ${fmt(v.estimated_duration_mins)} (~${Math.round(speed)} km/h). Tốc độ trung bình tối thiểu ~20 km/h, hãy giảm thời gian.`);
  const perKm = v.base_price / v.distance_km;
  if (perKm < 300) return helpers.message(`Giá vé quá thấp so với quãng đường (${Math.round(perKm)}đ/km, tối thiểu 300đ/km).`);
  if (perKm > 6000) return helpers.message(`Giá vé quá cao so với quãng đường (${Math.round(perKm)}đ/km, tối đa 6.000đ/km).`);
  const bad = (v.stops || []).find((x) => x.arrival_offset_mins > v.estimated_duration_mins);
  if (bad) return helpers.message('Thời điểm đến điểm dừng không được vượt quá tổng thời gian chạy của tuyến.');
  return v;
});
function fmt(m) { const h = Math.floor(m / 60), r = m % 60; return h ? `${h} giờ${r ? ' ' + r + ' phút' : ''}` : `${r} phút`; }
>>>>>>> 440519b (Cap nhat source code moi)
