
import express from 'express';
import { verifyEmail } from '../controllers/emailControllers.js';
const router = express.Router();

// Duong dan xac thuc email
router.get('/verify-email/:token', verifyEmail);

export default router;
