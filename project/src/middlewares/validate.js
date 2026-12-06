const { sendError } = require('../utils/response');

module.exports = (schema, redirectFallback = null) => (req, res, next) => {
  const { error, value } = schema.validate(req.body, {
    abortEarly: false,
    stripUnknown: true,
    convert: true
  });

  if (!error) {
    req.body = value;
    return next();
  }

  const formattedErrors = error.details.map((detail) => ({
    field: detail.path.join('.'),
    message: detail.message.replace(/"/g, '')
  }));

  if (req.originalUrl.startsWith('/api') || req.xhr || req.headers.accept?.includes('application/json')) {
    return sendError(res, 'Dữ liệu không hợp lệ', 400, formattedErrors);
  }

  if (req.flash) {
    req.flash('error', formattedErrors.map((e) => e.message).join('; '));
    req.flash('oldInput', JSON.stringify(req.body));
  }
  return res.redirect(redirectFallback || req.get('Referrer') || '/admin');
};