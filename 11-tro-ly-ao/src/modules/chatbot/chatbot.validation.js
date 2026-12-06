const Joi = require('joi');
const messageSchema = Joi.object({
  conversation_id: Joi.number().integer().positive(),
  message: Joi.string().trim().min(1).max(500).required()
    .messages({ 'string.max': 'Tin nhắn tối đa 500 ký tự', 'string.empty': 'Vui lòng nhập nội dung tin nhắn' }),
});
module.exports = { messageSchema };
