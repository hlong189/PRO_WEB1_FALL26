const router = require('express').Router();
const ctrl = require('./bus.controller');
const validate = require('../../../middlewares/validate');
const { busSchema } = require('./bus.validation');

router.get('/admin/buses', ctrl.renderPage);

router.get('/api/admin/buses', ctrl.getAll);
router.post('/api/admin/buses', validate(busSchema), ctrl.create);
router.put('/api/admin/buses/:id', validate(busSchema), ctrl.update);
router.delete('/api/admin/buses/:id', ctrl.remove);

module.exports = router;