const Joi = require('joi');

exports.stationSchema = Joi.object({
  name: Joi.string().trim().min(2).max(150).required(),
  province: Joi.string().trim().min(2).max(100).required(),
  address: Joi.string().trim().min(5).max(255).required(),
  phone: Joi.string().trim().max(20).allow('', null),
  status: Joi.string().valid('active', 'inactive').default('active')
});