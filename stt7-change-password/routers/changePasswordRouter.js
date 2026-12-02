
import express from 'express';

import {
    showChangePassword,
    changePassword
} from '../controllers/changePasswordController.js';

const router = express.Router();

// Hien thi giao dien doi mat khau
router.get('/change-password', showChangePassword);

// Xu ly doi mat khau
router.post('/change-password', changePassword);

export default router;
