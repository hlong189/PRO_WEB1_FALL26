'use strict';
const Joi = require('joi');
const phone = () => Joi.string().trim().custom((value, helpers) => {
  const normalized = value.replace(/[\s.\-()]/g, '');
  return /^(0|\+84)\d{8,10}$/.test(normalized) ? normalized : helpers.error('string.pattern.base');
}).messages({ 'string.pattern.base': 'Số điện thoại không hợp lệ' });
const email = () => Joi.string().trim().email({ tlds: { allow: false } }).max(255).messages({ 'string.email': 'Email không hợp lệ' });

function parse(schema, data) {
  const { error, value } = schema.validate(data, { abortEarly: false, stripUnknown: true });
  if (!error) {
    return { value, errors: [], fieldErrors: {} };
  }
  const errors = error.details.map((d) => ({
    field: d.path.join('.'),
    message: d.message.replace(/\"/g, ''),
  }));
  const fieldErrors = {};
  errors.forEach((e) => {
    if (!fieldErrors[e.field]) fieldErrors[e.field] = e.message;
  });
  return { value: data, errors, fieldErrors };
}

function parseOrThrow(schema, data) {
  const res = parse(schema, data);
  if (res.errors.length) {
    const { E } = require('./errors');
    throw E.validation(res.errors);
  }
  return res.value;
}

module.exports = { Joi, phone, email, parse, parseOrThrow };
