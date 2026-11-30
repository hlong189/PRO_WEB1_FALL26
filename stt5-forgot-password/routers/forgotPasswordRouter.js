
import express from 'express';

import {
    showForgotPassword,
    requestPasswordReset,
    showResetPassword,
    resetPassword,
    showResetSuccess
} from '../controllers/forgotPasswordController.js';

const router = express.Router();

router.get('/forgot-password', showForgotPassword);

router.post('/forgot-password', requestPasswordReset);

router.get('/reset-password/:token', showResetPassword);

router.post('/reset-password/:token', resetPassword);

router.get('/reset-success', showResetSuccess);

export default router;
