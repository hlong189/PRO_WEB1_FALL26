const Joi = require('joi');

exports.faqSchema = Joi.object({
  category: Joi.string().trim().max(100).default('Chung'),
  question: Joi.string().trim().min(5).required(),
  answer: Joi.string().trim().min(5).required(),
  display_order: Joi.number().integer().min(0).default(0),
  is_active: Joi.boolean().default(true)
});