const Joi = require('joi');

exports.busSchema = Joi.object({
  license_plate: Joi.string().trim().uppercase().min(5).max(20).required(),
  bus_type: Joi.string().valid('seat','sleeper','limousine').required(),
  seat_layout_id: Joi.number().integer().positive().required(),
  brand: Joi.string().trim().max(100).allow('', null),
  status: Joi.string().valid('active', 'maintenance', 'inactive').default('active')
});
