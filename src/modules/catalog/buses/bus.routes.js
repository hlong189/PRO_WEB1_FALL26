const router = require('express').Router();
const ctrl = require('./bus.controller');
const validate = require('../../../middlewares/validate');
const { busSchema } = require('./bus.validation');

router.get('/admin/buses', ctrl.renderPage);

router.get('/admin/buses', ctrl.getAll);
router.post('/admin/buses', validate(busSchema), ctrl.create);
router.put('/admin/buses/:id', validate(busSchema), ctrl.update);
router.delete('/admin/buses/:id', ctrl.remove);

module.exports = router;