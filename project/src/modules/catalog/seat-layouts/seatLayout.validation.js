const Joi = require('joi');

exports.seatLayoutSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required(),
  total_floors: Joi.number().integer().valid(1, 2).required(),
  total_rows: Joi.number().integer().min(1).max(20).required(),
  total_cols: Joi.number().integer().min(1).max(8).required(),
  description: Joi.string().trim().max(255).allow('', null),
  seats: Joi.array().min(1).items(
    Joi.object({
      seat_code: Joi.string().trim().uppercase().max(15).required(),
      floor: Joi.number().integer().valid(1, 2).required(),
      row_idx: Joi.number().integer().min(0).required(),
      col_idx: Joi.number().integer().min(0).required(),
      seat_type: Joi.string().valid('standard', 'vip', 'sleeper', 'limousine').default('sleeper'),
      price_surcharge: Joi.number().integer().min(0).default(0)
    })
  ).required()
});