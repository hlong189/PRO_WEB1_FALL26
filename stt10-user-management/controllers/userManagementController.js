
import db from '../../ss1-đk/config/database.js';
import path from 'path';
import { fileURLToPath } from 'url';

// Xac dinh duong dan thu muc hien tai
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Duong dan den giao dien quan ly nguoi dung
const adminUsersView = path.resolve(
    __dirname,
    '../views/admin-users.ejs'
);

// Hien thi danh sach nguoi dung
export async function showUsers(req, res) {
    try {
        const search = String(req.query.search || '').trim();

        // Truy van danh sach nguoi dung va vai tro
        const query = db('users as u')
            .leftJoin('user_roles as ur', 'u.id', 'ur.user_id')
            .leftJoin('roles as r', 'ur.role_id', 'r.id')
            .select(
                'u.id',
                'u.full_name',
                'u.email',
                'u.phone',
                'u.is_verified',
                'u.is_active',
                'u.created_at'
            )
            .select(
                db.raw(
                    "COALESCE(STRING_AGG(DISTINCT r.name, ', '), 'Chua phan quyen') AS roles"
                )
            )
            .groupBy(
                'u.id',
                'u.full_name',
                'u.email',
                'u.phone',
                'u.is_verified',
                'u.is_active',
                'u.created_at'
            )
            .orderBy('u.id', 'desc');

        // Tim kiem theo ho ten hoac email
        if (search) {
            query.where(function () {
                this.where('u.full_name', 'ilike', `%${search}%`)
                    .orWhere('u.email', 'ilike', `%${search}%`);
            });
        }

        const result = await query;
        console.log(result.map(user => ({
    id: user.id,
    email: user.email,
    is_active: user.is_active,
    type: typeof user.is_active
})));

        // Hien thi giao dien
       return res.render(adminUsersView, {
    users: result,
    search: search,
    currentUserId: req.session.user.id,
    full_name: req.session.user.full_name
});

    } catch (error) {
        console.error('Loi hien thi danh sach nguoi dung:', error);
        return res.status(500).send(
            'Khong the hien thi danh sach nguoi dung!'
        );
    }
}

// Khoa tai khoan nguoi dung
export async function lockUser(req, res) {
    try {
        const userId = Number(req.params.id);

        // Kiem tra ID hop le
        if (!Number.isInteger(userId) || userId <= 0) {
            return res.status(400).send('ID nguoi dung khong hop le!');
        }

        // Khong cho Admin tu khoa tai khoan cua minh
        if (userId === Number(req.session.user.id)) {
            return res.status(400).send(
                'Ban khong the tu khoa tai khoan cua minh!'
            );
        }

        // Cap nhat trang thai tai khoan
        const affectedRows = await db('users')
            .where({ id: userId })
            .update({
                is_active: false,
                updated_at: new Date()
            });

        if (affectedRows === 0) {
            return res.status(404).send('Khong tim thay nguoi dung!');
        }

        return res.redirect('/admin/users');

    } catch (error) {
        console.error('Loi khoa tai khoan:', error);
        return res.status(500).send('Khong the khoa tai khoan!');
    }
}

// Mo khoa tai khoan nguoi dung
export async function unlockUser(req, res) {
    try {
        const userId = Number(req.params.id);

        // Kiem tra ID hop le
        if (!Number.isInteger(userId) || userId <= 0) {
            return res.status(400).send('ID nguoi dung khong hop le!');
        }

        // Cap nhat trang thai tai khoan
        const affectedRows = await db('users')
            .where({ id: userId })
            .update({
                is_active: true,
                updated_at: new Date()
            });

        if (affectedRows === 0) {
            return res.status(404).send('Khong tim thay nguoi dung!');
        }

        return res.redirect('/admin/users');

    } catch (error) {
        console.error('Loi mo khoa tai khoan:', error);
        return res.status(500).send('Khong the mo khoa tai khoan!');
    }
}
