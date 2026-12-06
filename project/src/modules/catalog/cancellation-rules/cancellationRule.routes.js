const router = require('express').Router();
const ctrl = require('./cancellationRule.controller');
const validate = require('../../../middlewares/validate');
const { cancellationRuleSchema } = require('./cancellationRule.validation');

router.get('/api/admin/cancellation-rules', ctrl.getAll);
router.post('/api/admin/cancellation-rules', validate(cancellationRuleSchema), ctrl.create);
router.put('/api/admin/cancellation-rules/:id', validate(cancellationRuleSchema), ctrl.update);
router.delete('/api/admin/cancellation-rules/:id', ctrl.remove);

module.exports = router;