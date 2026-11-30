
import db from '../../ss1-đk/config/database.js';
import bcrypt from 'bcrypt';
import path from 'path';
import { fileURLToPath } from 'url';

// Xac dinh duong dan den file login.ejs
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const loginView = path.resolve(__dirname, '../views/login.ejs');

// Xu ly dang nhap
export async function login(req, res) {
    try {
        // Lay thong tin tu form dang nhap
        const email = String(req.body.email || '')
            .trim()
            .toLowerCase();

        const password = String(req.body.password || '');

        // Kiem tra thong tin bat buoc
        if (!email || !password) {
            return res.status(400).render(loginView, {
                error: 'Vui long nhap email va mat khau!'
            });
        }

        // Tim tai khoan theo email
        const user = await db('users')
            .where({ email })
            .first();

        // Kiem tra tai khoan co ton tai khong
        if (!user) {
            return res.status(400).render(loginView, {
                error: 'Email hoac mat khau khong chinh xac!'
            });
        }

        // Kiem tra mat khau
        const isMatch = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!isMatch) {
            return res.status(400).render(loginView, {
                error: 'Email hoac mat khau khong chinh xac!'
            });
        }

        // Kiem tra email da xac thuc chua
        if (!user.is_verified) {
            return res.status(403).render(loginView, {
                error: 'Vui long xac thuc email truoc khi dang nhap!'
            });
        }

        // Kiem tra tai khoan co bi khoa khong
        if (!user.is_active) {
            return res.status(403).render(loginView, {
                error: 'Tai khoan cua ban da bi khoa!'
            });
        }

        // Lay vai tro cua nguoi dung
        const userRoles = await db('user_roles')
            .join('roles', 'user_roles.role_id', 'roles.id')
            .where('user_roles.user_id', user.id)
            .select('roles.name');

        // Tao session dang nhap
        req.session.user = {
            id: user.id,
            full_name: user.full_name,
            email: user.email,
            roles: userRoles.map(role => role.name)
        };

        console.log('Dang nhap thanh cong:', user.email);

        // Chuyen ve trang chu
        return res.redirect('/');

    } catch (error) {
        console.error('Loi dang nhap:', error);

        return res.status(500).render(loginView, {
            error: 'Dang nhap that bai. Vui long thu lai!'
        });
    }
}
