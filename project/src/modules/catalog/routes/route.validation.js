const Joi = require('joi');

exports.routeSchema = Joi.object({
  code: Joi.string().trim().uppercase().min(2).max(30).required(),
  origin_station_id: Joi.number().integer().positive().required(),
  destination_station_id: Joi.number().integer().positive().disallow(Joi.ref('origin_station_id')).required(),
  distance_km: Joi.number().integer().positive().required(),
  estimated_duration_mins: Joi.number().integer().positive().required(),
  base_price: Joi.number().integer().positive().required(),
  status: Joi.string().valid('active', 'inactive').default('active'),
  stops: Joi.array().items(
    Joi.object({
      stop_id: Joi.number().integer().positive().required(),
      arrival_offset_mins: Joi.number().integer().min(0).default(0),
      stop_type: Joi.string().valid('pickup', 'dropoff', 'both').default('both'),
      is_customer_selectable: Joi.boolean().default(true)
    })
  ).default([])
});