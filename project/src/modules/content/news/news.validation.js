const Joi = require('joi');

exports.newsSchema = Joi.object({
  title: Joi.string().trim().min(5).max(255).required(),
  slug: Joi.string().trim().max(255).allow('', null),
  thumbnail: Joi.string().trim().max(500).allow('', null),
  summary: Joi.string().trim().allow('', null),
  content: Joi.string().trim().min(10).required(),
  status: Joi.string().valid('draft', 'published').default('published')
});