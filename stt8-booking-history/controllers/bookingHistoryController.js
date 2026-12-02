
import db from '../../ss1-đk/config/database.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const historyView = path.resolve(
    __dirname,
    '../views/booking-history.ejs'
);

const detailView = path.resolve(
    __dirname,
    '../views/booking-detail.ejs'
);

// Hien thi lich su dat ve
export async function showBookingHistory(req, res) {
    try {
        if (!req.session.user) {
            return res.redirect('/login');
        }

        const bookings = await db('bookings')
            .where({ user_id: req.session.user.id })
            .orderBy('created_at', 'desc');

        return res.render(historyView, {
            bookings
        });

    } catch (error) {
        console.error('Loi hien thi lich su dat ve:', error);
        return res.status(500).send(
            'Khong the tai lich su dat ve!'
        );
    }
}

// Hien thi chi tiet mot lan dat ve
export async function showBookingDetail(req, res) {
    try {
        if (!req.session.user) {
            return res.redirect('/login');
        }

        const booking = await db('bookings')
            .where({
                id: req.params.id,
                user_id: req.session.user.id
            })
            .first();

       if (!booking) {
    return res.status(404).render(
        path.resolve(__dirname, '../views/booking-not-found.ejs')
    );
}
        return res.render(detailView, {
            booking
        });

    } catch (error) {
        console.error('Loi hien thi chi tiet dat ve:', error);
        return res.status(500).send(
            'Khong the tai chi tiet dat ve!'
        );
    }
}
