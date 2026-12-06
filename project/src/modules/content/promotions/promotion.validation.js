const Joi = require('joi');

exports.promotionSchema = Joi.object({
  code: Joi.string().trim().uppercase().min(3).max(50).required(),
  title: Joi.string().trim().min(3).max(150).required(),
  discount_type: Joi.string().valid('percent', 'fixed').required(),
  discount_value: Joi.number().integer().positive().when('discount_type', {
    is: 'percent',
    then: Joi.number().max(100)
  }).required(),
  max_discount_amount: Joi.number().integer().positive().allow(null),
  min_order_amount: Joi.number().integer().min(0).default(0),
  start_date: Joi.date().iso().required(),
  end_date: Joi.date().iso().greater(Joi.ref('start_date')).required(),
  usage_limit: Joi.number().integer().min(1).required(),
  status: Joi.string().valid('active', 'inactive').default('active')
});