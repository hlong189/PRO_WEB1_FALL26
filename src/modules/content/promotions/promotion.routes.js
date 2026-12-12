const router = require('express').Router();
const ctrl = require('./promotion.controller');
const validate = require('../../../middlewares/validate');
const { promotionSchema } = require('./promotion.validation');

router.get('/admin/promotions', ctrl.renderAdminPage);

router.get('/admin/promotions', ctrl.getAll);
router.post('/admin/promotions', validate(promotionSchema), ctrl.create);
router.put('/admin/promotions/:id', validate(promotionSchema), ctrl.update);
router.delete('/admin/promotions/:id', ctrl.remove);

module.exports = router;