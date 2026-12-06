const router = require('express').Router();
const ctrl = require('./policy.controller');
const validate = require('../../../middlewares/validate');
const { policySchema } = require('./policy.validation');

router.get('/policies', ctrl.renderStaticPage);
router.get('/admin/policies', ctrl.renderAdminPage);

router.get('/api/admin/policies', ctrl.getAll);
router.put('/api/admin/policies/:type', validate(policySchema), ctrl.upsert);

module.exports = router;