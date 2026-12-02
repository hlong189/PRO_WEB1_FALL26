
import express from 'express';

import {
    showProfile,
    showEditProfile,
    updateProfile
} from '../controllers/profileController.js';

const router = express.Router();

router.get('/profile', showProfile);

router.get('/edit-profile', showEditProfile);

router.post('/edit-profile', updateProfile);

export default router;
