const Joi = require('joi');

exports.policySchema = Joi.object({
  title: Joi.string().trim().min(3).max(200).required(),
  content: Joi.string().trim().min(10).required()
});