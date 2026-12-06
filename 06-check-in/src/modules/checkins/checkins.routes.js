const express = require('express');
const c = require('./checkins.controller');
const { requireRole } = require('../../middlewares/auth');
const { validate } = require('../../middlewares/validate');
const { checkInSchema, idParamSchema } = require('./checkins.validation');

const router = express.Router();
const staffOrAdmin = requireRole('staff', 'admin');

// Chức năng 6 - Check-in: xác nhận hành khách lên xe (mã vé hoặc QR)
router.post('/check-ins', staffOrAdmin, validate(checkInSchema), c.create);
router.get('/check-ins/:id', staffOrAdmin, validate(idParamSchema, 'params'), c.detail);

module.exports = router;
