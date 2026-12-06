const router = require('express').Router();
const ctrl = require('./promotion.controller');
const validate = require('../../../middlewares/validate');
const { promotionSchema } = require('./promotion.validation');

router.get('/admin/promotions', ctrl.renderAdminPage);

router.get('/api/admin/promotions', ctrl.getAll);
router.post('/api/admin/promotions', validate(promotionSchema), ctrl.create);
router.put('/api/admin/promotions/:id', validate(promotionSchema), ctrl.update);
router.delete('/api/admin/promotions/:id', ctrl.remove);

module.exports = router;