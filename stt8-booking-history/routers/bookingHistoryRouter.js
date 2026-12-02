import express from 'express';

import {
    showBookingHistory,
    showBookingDetail
} from '../controllers/bookingHistoryController.js';

const router = express.Router();

router.get('/booking-history', showBookingHistory);

router.get('/booking-history/:id', showBookingDetail);

export default router;