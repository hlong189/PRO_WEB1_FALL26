const router = require('express').Router();
const ctrl = require('./route.controller');
const validate = require('../../../middlewares/validate');
const { routeSchema } = require('./route.validation');

router.get('/admin/routes', ctrl.renderPage);

router.get('/api/admin/routes', ctrl.getAll);
router.post('/api/admin/routes', validate(routeSchema), ctrl.create);
router.put('/api/admin/routes/:id', validate(routeSchema), ctrl.update);
router.delete('/api/admin/routes/:id', ctrl.remove);

module.exports = router;