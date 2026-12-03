
import db from '../../ss1-đk/config/database.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Hien thi danh sach tai khoan
export async function showUsers(req, res) {
    try {
        const search = req.query.search || '';

        const result = await db.raw(
            `
            SELECT
                u.id,
                u.full_name,
                u.email,
                u.phone,
                u.is_verified,
                u.is_active,
                u.created_at,
                COALESCE(
                    STRING_AGG(DISTINCT r.name, ', '),
                    'Chua phan quyen'
                ) AS roles
            FROM users u
            LEFT JOIN user_roles ur ON u.id = ur.user_id
            LEFT JOIN roles r ON ur.role_id = r.id
            WHERE
                u.full_name ILIKE ?
                OR u.email ILIKE ?
            GROUP BY
                u.id,
                u.full_name,
                u.email,
                u.phone,
                u.is_verified,
                u.is_active,
                u.created_at
            ORDER BY u.id DESC
            `,
            [`%${search}%`, `%${search}%`]
        );

        res.render(
            path.resolve(__dirname, '../views/admin-users.ejs'),
            {
                users: result.rows,
                search: search
            }
        );

    } catch (error) {
        console.error('Loi hien thi danh sach tai khoan:', error);
        res.status(500).send('Loi khi tai danh sach tai khoan!');
    }
}

 
// Khoa tai khoan
export async function lockUser(req, res) {
    try {
        const userId = Number(req.params.id);

        // Khong cho phep tu khoa tai khoan cua minh
        if (userId === Number(req.session.user.id)) {
            return res.status(400).send(
                'Ban khong the tu khoa tai khoan cua minh!'
            );
        }

        await db('users')
            .where({ id: userId })
            .update({
                is_active: false,
                updated_at: new Date()
            });

        res.redirect('/admin/users');

    } catch (error) {
        console.error('Loi khoa tai khoan:', error);
        res.status(500).send('Khong the khoa tai khoan!');
    }
}

// Mo khoa tai khoan
export async function unlockUser(req, res) {
    try {
        const userId = Number(req.params.id);

        await db('users')
            .where({ id: userId })
            .update({
                is_active: true,
                updated_at: new Date()
            });

        res.redirect('/admin/users');

    } catch (error) {
        console.error('Loi mo khoa tai khoan:', error);
        res.status(500).send('Khong the mo khoa tai khoan!');
    }
}
