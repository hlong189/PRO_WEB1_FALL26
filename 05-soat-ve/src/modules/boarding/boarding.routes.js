const express = require('express');
const c = require('./boarding.controller');
const { requireRole } = require('../../middlewares/auth');

const router = express.Router();
const staffOrAdmin = requireRole('staff', 'admin');

// Chức năng 5 - Soát vé: nhân viên xem hành khách và lượt check-in của chuyến được phân công
router.get('/staff/trips/:id/passengers', staffOrAdmin, c.requireTripAccess, c.passengers);
router.get('/staff/trips/:id/check-ins', staffOrAdmin, c.requireTripAccess, c.checkIns);

module.exports = router;
