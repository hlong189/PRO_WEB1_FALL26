const Joi = require('joi');
<<<<<<< HEAD

exports.stopSchema = Joi.object({
  station_id: Joi.number().integer().positive().required(),
  name: Joi.string().trim().min(2).max(150).required(),
  province: Joi.string().trim().min(2).max(100).required(),
=======
const { canonicalProvince } = require('../../../utils/provinces');

exports.stopSchema = Joi.object({
  station_id: Joi.number().integer().positive().required(),
  name: Joi.string().trim().min(2).max(150).required().messages({ 'string.min': 'Tên phải có ít nhất 2 ký tự' }),
  province: Joi.string().trim().required().custom((v, h) => canonicalProvince(v) || h.error('any.invalid')).messages({ 'any.invalid': 'Tỉnh/thành không hợp lệ, vui lòng chọn từ danh sách', 'any.required': 'Vui lòng chọn tỉnh/thành', 'string.empty': 'Vui lòng chọn tỉnh/thành' }),
>>>>>>> 440519b (Cap nhat source code moi)
  address: Joi.string().trim().min(5).max(255).required(),
  stop_type: Joi.string().valid('pickup', 'dropoff', 'both').default('both'),
  status: Joi.string().valid('active', 'inactive').default('active')
});