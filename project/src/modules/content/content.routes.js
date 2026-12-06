const router = require('express').Router();

router.use(require('./news/news.routes'));
router.use(require('./promotions/promotion.routes'));
router.use(require('./faqs/faq.routes'));
router.use(require('./policies/policy.routes'));

module.exports = router;