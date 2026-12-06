const Joi = require('joi');
const { TICKET_CODE_RE } = require('../tickets/tickets.constants');

// Gửi ticket_code HOẶC qr_payload (đúng một trong hai)
const checkInSchema = Joi.object({
  trip_id: Joi.number().integer().positive().required(),
  ticket_code: Joi.string().trim().uppercase().pattern(TICKET_CODE_RE)
    .messages({ 'string.pattern.base': 'Mã vé không đúng định dạng (ví dụ K7M2QX9P-01)' }),
  qr_payload: Joi.string().trim().max(100),
}).xor('ticket_code', 'qr_payload')
  .messages({ 'object.missing': 'Cần nhập mã vé hoặc quét mã QR', 'object.xor': 'Chỉ gửi mã vé hoặc nội dung QR, không gửi cả hai' });

const idParamSchema = Joi.object({ id: Joi.number().integer().positive().required() });

module.exports = { checkInSchema, idParamSchema };
