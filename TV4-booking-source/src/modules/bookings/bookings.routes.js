'use strict';
const express = require('express');
const c = require('./bookings.controller');
const { requireAuth, requireAdmin } = require('../../middlewares/auth');
const { lookupLimiter, seatHoldLimiter } = require('../../middlewares/rateLimit');

const web = express.Router();
const api = express.Router();
const CODE = ':code([A-Za-z0-9]{8})';

/* ---- Web ---- */
web.get('/trips/:id(\\d+)/seats', c.seatsPage);
web.get('/checkout', c.checkoutPage);
web.post('/checkout', seatHoldLimiter, c.checkoutSubmit);
web.get('/bookings/lookup', c.lookupPage);
web.post('/bookings/lookup', lookupLimiter, c.lookupSubmit);
web.get(`/bookings/${CODE}`, c.detailPage);
web.get(`/bookings/${CODE}/pay`, c.payPage);
web.post(`/bookings/${CODE}/pay`, c.paySubmit);
web.get(`/bookings/${CODE}/complete`, c.completePage);
web.get(`/bookings/${CODE}/cancel`, c.cancelPage);
web.post(`/bookings/${CODE}/cancel`, c.cancelSubmit);
web.get(`/bookings/${CODE}/cancelled`, c.cancelledPage);
web.get('/account/bookings', requireAuth, c.accountList);
web.get('/admin/bookings', requireAdmin, c.adminList);

/* ---- API ---- */
api.get('/trips/:id(\\d+)/seats', c.apiSeatMap);
api.post('/trips/:id(\\d+)/seats/hold', seatHoldLimiter, c.apiHold);
api.post('/seats/release', c.apiRelease);
api.post('/bookings/quote', c.apiQuote);
api.post('/bookings', seatHoldLimiter, c.apiCreate);
api.post('/bookings/lookup', lookupLimiter, c.apiLookup);
api.get('/bookings', requireAuth, c.apiMine);
api.get(`/bookings/${CODE}`, c.apiGet);
api.patch(`/bookings/${CODE}/cancel`, c.apiCancel);
// Giữ tương thích cho client đang dùng phiên bản API trước.
api.post(`/bookings/${CODE}/cancel`, c.apiCancel);
api.post('/payments/simulate', c.apiSimulate);
api.get('/admin/bookings', requireAdmin, c.apiAdminList);

module.exports = { web, api };
