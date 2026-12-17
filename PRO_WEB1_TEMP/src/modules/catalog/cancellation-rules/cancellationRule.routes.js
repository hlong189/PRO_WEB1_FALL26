const router = require('express').Router();
const ctrl = require('./cancellationRule.controller');
const validate = require('../../../middlewares/validate');
const { cancellationRuleSchema } = require('./cancellationRule.validation');

router.get('/admin/cancellation-rules', ctrl.getAll);
router.post('/admin/cancellation-rules', validate(cancellationRuleSchema), ctrl.create);
router.put('/admin/cancellation-rules/:id', validate(cancellationRuleSchema), ctrl.update);
router.delete('/admin/cancellation-rules/:id', ctrl.remove);

module.exports = router;