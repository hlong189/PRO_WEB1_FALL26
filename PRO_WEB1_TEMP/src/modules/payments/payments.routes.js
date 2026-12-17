'use strict';
const express = require('express');
const c = require('./payments.controller');
const web = express.Router();
const api = express.Router();
web.get('/bookings/:code/pay', c.payPage);
web.post('/bookings/:code/pay', c.paySubmit);
api.post('/payments/simulate', c.apiSimulate);
module.exports = { web, api };
