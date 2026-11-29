'use strict';
const Joi = require('joi');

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

module.exports = { Joi, parse, parseOrThrow };
