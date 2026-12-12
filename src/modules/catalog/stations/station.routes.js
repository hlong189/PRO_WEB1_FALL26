const router = require('express').Router();
const ctrl = require('./station.controller');
const validate = require('../../../middlewares/validate');
const { stationSchema } = require('./station.validation');

router.get('/locations/suggest', ctrl.suggestLocations);
router.get('/admin/stations', ctrl.renderPage);

router.get('/admin/stations', ctrl.getAll);
router.post('/admin/stations', validate(stationSchema), ctrl.create);
router.put('/admin/stations/:id', validate(stationSchema), ctrl.update);
router.delete('/admin/stations/:id', ctrl.remove);

module.exports = router;