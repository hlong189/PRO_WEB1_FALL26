const router = require('express').Router();
const ctrl = require('./route.controller');
const validate = require('../../../middlewares/validate');
const { routeSchema } = require('./route.validation');

router.get('/admin/routes', ctrl.renderPage);

router.get('/admin/routes', ctrl.getAll);
router.post('/admin/routes', validate(routeSchema), ctrl.create);
router.put('/admin/routes/:id', validate(routeSchema), ctrl.update);
router.delete('/admin/routes/:id', ctrl.remove);

module.exports = router;