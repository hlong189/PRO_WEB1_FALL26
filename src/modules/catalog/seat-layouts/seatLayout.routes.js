const router = require('express').Router();
const ctrl = require('./seatLayout.controller');
const validate = require('../../../middlewares/validate');
const { seatLayoutSchema } = require('./seatLayout.validation');

router.get('/admin/seat-layouts', ctrl.renderPage);

router.get('/admin/seat-layouts', ctrl.getAll);
router.get('/admin/seat-layouts/:id', ctrl.getDetail);
router.post('/admin/seat-layouts', validate(seatLayoutSchema), ctrl.create);
router.delete('/admin/seat-layouts/:id', ctrl.remove);

module.exports = router;