const Joi = require('joi');
<<<<<<< HEAD

exports.stationSchema = Joi.object({
  name: Joi.string().trim().min(2).max(150).required(),
  province: Joi.string().trim().min(2).max(100).required(),
  address: Joi.string().trim().min(5).max(255).required(),
  phone: Joi.string().trim().max(20).allow('', null),
=======
const { canonicalProvince } = require('../../../utils/provinces');

exports.stationSchema = Joi.object({
  name: Joi.string().trim().min(2).max(150).required().messages({ 'string.min': 'Tên phải có ít nhất 2 ký tự' }),
  province: Joi.string().trim().required().custom((v, h) => canonicalProvince(v) || h.error('any.invalid')).messages({ 'any.invalid': 'Tỉnh/thành không hợp lệ, vui lòng chọn từ danh sách', 'any.required': 'Vui lòng chọn tỉnh/thành', 'string.empty': 'Vui lòng chọn tỉnh/thành' }),
  address: Joi.string().trim().min(5).max(255).required(),
  phone: Joi.string().trim().pattern(/^(0|\+84)[0-9 .-]{8,12}$/).allow('', null).messages({ 'string.pattern.base': 'Số điện thoại không hợp lệ' }),
>>>>>>> 440519b (Cap nhat source code moi)
  status: Joi.string().valid('active', 'inactive').default('active')
});