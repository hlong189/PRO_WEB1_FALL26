
import express from 'express';

import {
    showStaffDashboard,
    showAdminDashboard
} from '../controllers/rbacController.js';

import {
    requireAuth,
    requireRole
} from '../../ss1-đk/middleware/authMiddleware.js';

const router = express.Router();

// Trang danh cho Staff
router.get(
    '/staff-dashboard',
    requireAuth,
    requireRole('staff'),
    showStaffDashboard
);

// Trang danh cho Admin
router.get(
    '/admin-dashboard',
    requireAuth,
    requireRole('admin'),
    showAdminDashboard
);

export default router;
