const { E } = require('../utils/errors');

/**
 * Kiểm tra dữ liệu bằng Joi. Kết quả đã làm sạch nằm ở req.valid[source]
 * (Express 5: req.query là getter, không gán đè được).
 */
function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const input = source === 'body' ? req.body || {} : req[source];
    const { value, error } = schema.validate(input, {
      abortEarly: false, stripUnknown: true, convert: true,
    });
    if (error) {
      const errors = error.details.map((d) => ({
        field: d.path.join('.'), message: d.message.replace(/"/g, ''),
      }));
      return next(E.validation(errors));
    }
    req.valid = req.valid || {};
    req.valid[source] = value;
    next();
  };
}
module.exports = { validate };
