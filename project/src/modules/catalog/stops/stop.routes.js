const router = require('express').Router();
const ctrl = require('./stop.controller');
const validate = require('../../../middlewares/validate');
const { stopSchema } = require('./stop.validation');

router.get('/admin/stops', ctrl.renderPage);

router.get('/api/admin/stops', ctrl.getAll);
router.post('/api/admin/stops', validate(stopSchema), ctrl.create);
router.put('/api/admin/stops/:id', validate(stopSchema), ctrl.update);
router.delete('/api/admin/stops/:id', ctrl.remove);

module.exports = router;