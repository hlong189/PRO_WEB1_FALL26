
import express from 'express';

import {
    showUsers,
    lockUser,
    unlockUser
} from '../controllers/userManagementController.js';

import {
    requireAuth,
    requireRole
} from '../../ss1-đk/middleware/authMiddleware.js';

const router = express.Router();

// Hien thi danh sach nguoi dung
router.get('/admin/users', requireAuth, requireRole('admin'), showUsers);

// Khoa tai khoan
router.post('/admin/users/:id/lock', requireAuth, requireRole('admin'), lockUser);

// Mo khoa tai khoan
router.post('/admin/users/:id/unlock', requireAuth, requireRole('admin'), unlockUser);

export default router;
