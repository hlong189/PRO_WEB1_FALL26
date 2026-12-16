'use strict';
const express = require('express');
const ctrl = require('./trips.controller');
const adm = require('./trips.admin.controller');
const { requireAdmin } = require('../../middlewares/auth');

const web = express.Router();
const api = express.Router();

/* ---- Khách ---- */
web.get('/search', ctrl.searchPage);
web.get('/search/results', ctrl.searchResultsPartial);
web.get('/trips/:id', ctrl.detailPage);

/* ---- Quản trị chuyến ---- */
web.get('/admin/trips', requireAdmin, adm.indexPage);
web.get('/admin/trips/new', requireAdmin, adm.newPage);
web.post('/admin/trips', requireAdmin, adm.createAction);
web.get('/admin/trips/route-defaults', requireAdmin, adm.routeDefaults);
<<<<<<< HEAD
=======
web.get('/admin/trips/bus-options', requireAdmin, adm.busOptions);
>>>>>>> 440519b (Cap nhat source code moi)
web.get('/admin/trips/bus-check', requireAdmin, adm.busCheck);
web.get('/admin/trips/:id', requireAdmin, adm.showPage);
web.get('/admin/trips/:id/edit', requireAdmin, adm.editPage);
web.post('/admin/trips/:id', requireAdmin, adm.updateAction);
web.post('/admin/trips/:id/publish', requireAdmin, adm.statusAction('active'));
web.post('/admin/trips/:id/depart', requireAdmin, adm.statusAction('departed'));
web.post('/admin/trips/:id/complete', requireAdmin, adm.statusAction('completed'));
web.post('/admin/trips/:id/cancel', requireAdmin, adm.statusAction('cancelled'));

/* ---- API công khai ---- */
api.get('/locations/suggest', ctrl.apiSuggest);
api.get('/trips', ctrl.apiListPublic);
api.get('/trips/search', ctrl.apiSearch);
api.get('/trips/:id', ctrl.apiDetail);
api.get('/trips/:id/stops', ctrl.apiStops);

/* ---- API quản trị ---- */
api.get('/admin/trips', requireAdmin, adm.apiList);
api.post('/admin/trips', requireAdmin, adm.apiCreate);
<<<<<<< HEAD
=======
api.get('/admin/trips/route-defaults', requireAdmin, adm.routeDefaults);
api.get('/admin/trips/bus-check', requireAdmin, adm.busCheck);
api.get('/admin/trips/bus-options', requireAdmin, adm.busOptions);
>>>>>>> 440519b (Cap nhat source code moi)
api.get('/admin/trips/:id', requireAdmin, adm.apiGet);
api.patch('/admin/trips/:id', requireAdmin, adm.apiUpdate);
api.patch('/admin/trips/:id/status', requireAdmin, adm.apiStatus);
api.delete('/admin/trips/:id', requireAdmin, adm.apiCancel);

module.exports = { web, api };
