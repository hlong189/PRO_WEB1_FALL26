const router = require('express').Router();
const ctrl = require('./faq.controller');
const validate = require('../../../middlewares/validate');
const { faqSchema } = require('./faq.validation');

router.get('/faqs', ctrl.renderStaticPage);
router.get('/admin/faqs', ctrl.renderAdminPage);

router.get('/api/admin/faqs', ctrl.getAll);
router.post('/api/admin/faqs', validate(faqSchema), ctrl.create);
router.put('/api/admin/faqs/:id', validate(faqSchema), ctrl.update);
router.delete('/api/admin/faqs/:id', ctrl.remove);

module.exports = router;