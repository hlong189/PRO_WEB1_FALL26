const router = require('express').Router();

router.use(require('../modules/catalog/catalog.routes'));
router.use(require('../modules/content/content.routes'));
router.get('/admin', (req, res) => res.redirect('/admin/stations'));

module.exports = router;