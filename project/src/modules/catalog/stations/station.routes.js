const router = require('express').Router();
const ctrl = require('./station.controller');
const validate = require('../../../middlewares/validate');
const { stationSchema } = require('./station.validation');

router.get('/api/locations/suggest', ctrl.suggestLocations);
router.get('/admin/stations', ctrl.renderPage);

router.get('/api/admin/stations', ctrl.getAll);
router.post('/api/admin/stations', validate(stationSchema), ctrl.create);
router.put('/api/admin/stations/:id', validate(stationSchema), ctrl.update);
router.delete('/api/admin/stations/:id', ctrl.remove);

module.exports = router;