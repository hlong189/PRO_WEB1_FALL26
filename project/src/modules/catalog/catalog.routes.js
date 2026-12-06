const router = require('express').Router();

router.use(require('./stations/station.routes'));
router.use(require('./stops/stop.routes'));
router.use(require('./routes/route.routes'));
router.use(require('./seat-layouts/seatLayout.routes'));
router.use(require('./buses/bus.routes'));
router.use(require('./cancellation-rules/cancellationRule.routes'));

module.exports = router;