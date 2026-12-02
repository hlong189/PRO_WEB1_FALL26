
import path from 'path';
import { fileURLToPath } from 'url';
import db from '../../ss1-đk/config/database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const profileView = path.resolve(__dirname, '../views/profile.ejs');
const editProfileView = path.resolve(__dirname, '../views/edit-profile.ejs');

// Hien thi ho so ca nhan
export async function showProfile(req, res) {
    try {
        if (!req.session.user) {
            return res.redirect('/login');
        }

        const user = await db('users')
            .where({ id: req.session.user.id })
            .first();

        if (!user) {
            return res.redirect('/login');
        }

        return res.render(profileView, { user });

    } catch (error) {
        console.error('Loi hien thi ho so:', error);
        return res.status(500).send('Khong the hien thi ho so ca nhan');
    }
}

// Hien thi form chinh sua ho so
export async function showEditProfile(req, res) {
    try {
        if (!req.session.user) {
            return res.redirect('/login');
        }

        const user = await db('users')
            .where({ id: req.session.user.id })
            .first();

        if (!user) {
            return res.redirect('/login');
        }

        return res.render(editProfileView, {
            user,
            error: null
        });

    } catch (error) {
        console.error('Loi hien thi form:', error);
        return res.status(500).send('Khong the hien thi form chinh sua');
    }
}

// Cap nhat ho so ca nhan
export async function updateProfile(req, res) {
    try {
        if (!req.session.user) {
            return res.redirect('/login');
        }

        const { full_name, phone } = req.body;

        if (!full_name || !full_name.trim()) {
            const user = await db('users')
                .where({ id: req.session.user.id })
                .first();

            return res.status(400).render(editProfileView, {
                user,
                error: 'Vui long nhap ho ten'
            });
        }

        await db('users')
            .where({ id: req.session.user.id })
            .update({
                full_name: full_name.trim(),
                phone: phone ? phone.trim() : '',
                updated_at: db.fn.now()
            });

        // Cap nhat thong tin trong session
        req.session.user.full_name = full_name.trim();
        req.session.user.phone = phone ? phone.trim() : '';

        return res.redirect('/profile');

    } catch (error) {
        console.error('Loi cap nhat ho so:', error);
        return res.status(500).send('Khong the cap nhat ho so');
    }
}
