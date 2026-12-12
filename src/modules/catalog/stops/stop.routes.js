const router = require('express').Router();
const ctrl = require('./stop.controller');
const validate = require('../../../middlewares/validate');
const { stopSchema } = require('./stop.validation');

router.get('/admin/stops', ctrl.renderPage);

router.get('/admin/stops', ctrl.getAll);
router.post('/admin/stops', validate(stopSchema), ctrl.create);
router.put('/admin/stops/:id', validate(stopSchema), ctrl.update);
router.delete('/admin/stops/:id', ctrl.remove);

module.exports = router;