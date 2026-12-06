const Joi = require('joi');

exports.stopSchema = Joi.object({
  station_id: Joi.number().integer().positive().required(),
  name: Joi.string().trim().min(2).max(150).required(),
  province: Joi.string().trim().min(2).max(100).required(),
  address: Joi.string().trim().min(5).max(255).required(),
  stop_type: Joi.string().valid('pickup', 'dropoff', 'both').default('both'),
  status: Joi.string().valid('active', 'inactive').default('active')
});