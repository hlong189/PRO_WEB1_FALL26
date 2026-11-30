
import express from 'express';

import {
    showLogoutPage,
    showLogoutSuccess
} from '../controllers/logoutController.js';

const router = express.Router();

// Hien thi trang dang xuat
router.get('/logout', showLogoutPage);

// Hien thi trang dang xuat thanh cong
router.get('/logout-success', showLogoutSuccess);

export default router;
