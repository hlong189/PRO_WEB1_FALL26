
import db from '../../ss1-đk/config/database.js';
import bcrypt from 'bcrypt';
import path from 'path';
import { fileURLToPath } from 'url';

// Xac dinh duong dan den cac giao dien
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const changePasswordView = path.resolve(
    __dirname,
    '../views/change-password.ejs'
);

const successView = path.resolve(
    __dirname,
    '../views/change-password-success.ejs'
);

// Hien thi giao dien doi mat khau
export function showChangePassword(req, res) {
    if (!req.session.user) {
        return res.redirect('/login');
    }

    return res.render(changePasswordView, {
        error: null
    });
}

// Xu ly doi mat khau
export async function changePassword(req, res) {
    try {
        // Kiem tra dang nhap
        if (!req.session.user) {
            return res.redirect('/login');
        }

        // Lay du lieu tu form
        const currentPassword = String(req.body.currentPassword || '');
        const newPassword = String(req.body.newPassword || '');
        const confirmPassword = String(req.body.confirmPassword || '');

        // Kiem tra cac truong bat buoc
        if (!currentPassword || !newPassword || !confirmPassword) {
            return res.status(400).render(changePasswordView, {
                error: 'Vui long nhap day du thong tin!'
            });
        }

        // Kiem tra do dai mat khau moi
        if (newPassword.length < 8) {
            return res.status(400).render(changePasswordView, {
                error: 'Mat khau moi phai co it nhat 8 ky tu!'
            });
        }

        // Kiem tra mat khau xac nhan
        if (newPassword !== confirmPassword) {
            return res.status(400).render(changePasswordView, {
                error: 'Mat khau xac nhan khong khop!'
            });
        }

        // Tim tai khoan dang dang nhap
        const user = await db('users')
            .where({ id: req.session.user.id })
            .first();

        if (!user) {
            return res.redirect('/login');
        }

        // Kiem tra mat khau hien tai
        const isMatch = await bcrypt.compare(
            currentPassword,
            user.password_hash
        );

        if (!isMatch) {
            return res.status(400).render(changePasswordView, {
                error: 'Mat khau hien tai khong chinh xac!'
            });
        }

        // Khong cho dung lai mat khau cu
        if (currentPassword === newPassword) {
            return res.status(400).render(changePasswordView, {
                error: 'Mat khau moi phai khac mat khau hien tai!'
            });
        }

        // Ma hoa mat khau moi
        const newPasswordHash = await bcrypt.hash(newPassword, 10);

        // Cap nhat mat khau trong database
        await db('users')
            .where({ id: user.id })
            .update({
                password_hash: newPasswordHash,
                updated_at: new Date()
            });

        // Hien thi trang doi mat khau thanh cong
        return res.render(successView);

    } catch (error) {
        console.error('Loi doi mat khau:', error);

        return res.status(500).render(changePasswordView, {
            error: 'Doi mat khau that bai. Vui long thu lai!'
        });
    }
}
