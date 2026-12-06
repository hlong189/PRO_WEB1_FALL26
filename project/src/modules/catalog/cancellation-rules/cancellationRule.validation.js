const Joi = require('joi');

exports.cancellationRuleSchema = Joi.object({
  min_hours_before_departure: Joi.number().integer().min(0).required(),
  refund_percent: Joi.number().integer().min(0).max(100).required(),
  description: Joi.string().trim().min(5).max(255).required(),
  is_active: Joi.boolean().default(true)
});