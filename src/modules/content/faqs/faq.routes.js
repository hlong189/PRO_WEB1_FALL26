const router = require('express').Router();
const ctrl = require('./faq.controller');
const validate = require('../../../middlewares/validate');
const { faqSchema } = require('./faq.validation');

router.get('/faqs', ctrl.renderStaticPage);
router.get('/admin/faqs', ctrl.renderAdminPage);

router.get('/admin/faqs', ctrl.getAll);
router.post('/admin/faqs', validate(faqSchema), ctrl.create);
router.put('/admin/faqs/:id', validate(faqSchema), ctrl.update);
router.delete('/admin/faqs/:id', ctrl.remove);

module.exports = router;