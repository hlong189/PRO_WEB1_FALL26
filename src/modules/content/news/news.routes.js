const router = require('express').Router();
const ctrl = require('./news.controller');
const validate = require('../../../middlewares/validate');
const { newsSchema } = require('./news.validation');

router.get('/admin/news', ctrl.renderAdminPage);

router.get('/admin/news', ctrl.getAll);
router.post('/admin/news', validate(newsSchema), ctrl.create);
router.put('/admin/news/:id', validate(newsSchema), ctrl.update);
router.delete('/admin/news/:id', ctrl.remove);

module.exports = router;