
import path from 'path';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { fileURLToPath } from 'url';

import db from '../../ss1-đk/config/database.js';
import { sendEmail } from '../../stt2-email/config/mailer.js';

// Xac dinh duong dan den thu muc hien tai
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Xac dinh duong dan den cac giao dien
const forgotPasswordView = path.resolve(
    __dirname,
    '../views/forgot-password.ejs'
);

const resetPasswordView = path.resolve(
    __dirname,
    '../views/reset-password.ejs'
);

const resetSuccessView = path.resolve(
    __dirname,
    '../views/reset-success.ejs'
);

// Hien thi giao dien quen mat khau
export function showForgotPassword(req, res) {
    return res.render(forgotPasswordView, {
        message: null,
        error: null
    });
}

// Xu ly yeu cau quen mat khau va gui email
export async function requestPasswordReset(req, res) {
    try {
        const email = String(req.body.email || '')
            .trim()
            .toLowerCase();

        if (!email) {
            return res.status(400).render(forgotPasswordView, {
                message: null,
                error: 'Vui long nhap dia chi email!'
            });
        }

        // Tim tai khoan theo email
        const user = await db('users')
            .where({ email })
            .first();

        // Khong tiet lo email co ton tai hay khong
        if (!user) {
            return res.render(forgotPasswordView, {
                message: 'Neu email ton tai, huong dan khoi phuc mat khau se duoc gui den hop thu cua ban.',
                error: null
            });
        }

        // Tao token ngau nhien
        const token = crypto.randomBytes(32).toString('hex');

        // Ma hoa token truoc khi luu vao database
        const tokenHash = crypto
            .createHash('sha256')
            .update(token)
            .digest('hex');

        // Token co hieu luc trong 30 phut
        const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

        // Vo hieu hoa cac token cu chua su dung
        await db('password_resets')
            .where({ user_id: user.id })
            .whereNull('used_at')
            .update({
                used_at: new Date(),
                updated_at: new Date()
            });

        // Luu token moi vao database
        await db('password_resets').insert({
            user_id: user.id,
            token_hash: tokenHash,
            expires_at: expiresAt,
            used_at: null,
            created_at: new Date(),
            updated_at: new Date()
        });

        // Tao duong dan khoi phuc mat khau
        const resetLink =
            `${process.env.APP_URL}/reset-password/${token}`;

        // Gui email khoi phuc mat khau
        await sendEmail(
            email,
            'Yeu cau dat lai mat khau - Bus Ticket Booking',
            `
            <!DOCTYPE html>
            <html lang="vi">
            <head>
                <meta charset="UTF-8">
                <title>Khoi phuc mat khau</title>
            </head>

            <body style="
                margin: 0;
                padding: 30px;
                background-color: #f4f6f9;
                font-family: Arial, sans-serif;
            ">

                <div style="
                    max-width: 550px;
                    margin: auto;
                    padding: 35px;
                    background-color: #ffffff;
                    border-radius: 12px;
                    box-shadow: 0 4px 15px rgba(0,0,0,0.08);
                ">

                    <h2 style="
                        color: #007bff;
                        text-align: center;
                    ">
                        BUS TICKET BOOKING
                    </h2>

                    <h3>
                        Xin chao ${user.full_name || 'Quy khach'},
                    </h3>

                    <p style="color: #555; line-height: 1.7;">
                        Chung toi nhan duoc yeu cau dat lai mat khau
                        cho tai khoan Bus Ticket Booking cua ban.
                    </p>

                    <p style="color: #555; line-height: 1.7;">
                        Vui long nhan vao nut ben duoi de dat lai
                        mat khau:
                    </p>

                    <div style="text-align: center; margin: 30px 0;">

                        <a href="${resetLink}" style="
                            display: inline-block;
                            padding: 14px 28px;
                            background-color: #007bff;
                            color: white;
                            text-decoration: none;
                            border-radius: 6px;
                            font-weight: bold;
                        ">
                            DAT LAI MAT KHAU
                        </a>

                    </div>

                    <p style="color: #555; line-height: 1.7;">
                        Luu y: Duong link chi co hieu luc trong
                        30 phut va chi duoc su dung mot lan.
                    </p>

                    <p style="color: #555; line-height: 1.7;">
                        Neu ban khong yeu cau khoi phuc mat khau,
                        vui long bo qua email nay.
                    </p>

                    <hr style="
                        border: none;
                        border-top: 1px solid #eeeeee;
                    ">

                    <p style="
                        color: #999;
                        font-size: 12px;
                        text-align: center;
                    ">
                        Email tu dong tu he thong Bus Ticket Booking.
                        Vui long khong tra loi email nay.
                    </p>

                </div>

            </body>
            </html>
            `
        );

        return res.render(forgotPasswordView, {
            message: 'Huong dan khoi phuc mat khau da duoc gui den Gmail. Vui long kiem tra hop thu!',
            error: null
        });

    } catch (error) {
        console.error('Loi gui email khoi phuc mat khau:', error);

        return res.status(500).render(forgotPasswordView, {
            message: null,
            error: 'Khong the gui email. Vui long thu lai sau!'
        });
    }
}

// Hien thi giao dien dat lai mat khau tu link Gmail
export async function showResetPassword(req, res) {
    try {
        const token = String(req.params.token || '');

        const tokenHash = crypto
            .createHash('sha256')
            .update(token)
            .digest('hex');

        const resetRequest = await db('password_resets')
            .where({ token_hash: tokenHash })
            .whereNull('used_at')
            .andWhere('expires_at', '>', new Date())
            .first();

        if (!resetRequest) {
            return res.status(400).send(
                'Lien ket khoi phuc mat khau khong hop le hoac da het han!'
            );
        }

        return res.render(resetPasswordView, {
            token,
            error: null
        });

    } catch (error) {
        console.error('Loi kiem tra token:', error);

        return res.status(500).send(
            'Khong the mo lien ket khoi phuc mat khau!'
        );
    }
}

// Xu ly dat lai mat khau
export async function resetPassword(req, res) {
    try {
        const token = String(req.params.token || '');
        const password = String(req.body.password || '');
        const confirmPassword = String(req.body.confirmPassword || '');

        if (!password || !confirmPassword) {
            return res.status(400).render(resetPasswordView, {
                token,
                error: 'Vui long nhap day du mat khau!'
            });
        }

        if (password.length < 8) {
            return res.status(400).render(resetPasswordView, {
                token,
                error: 'Mat khau phai co it nhat 8 ky tu!'
            });
        }

        if (password !== confirmPassword) {
            return res.status(400).render(resetPasswordView, {
                token,
                error: 'Mat khau xac nhan khong khop!'
            });
        }

        const tokenHash = crypto
            .createHash('sha256')
            .update(token)
            .digest('hex');

        const resetRequest = await db('password_resets')
            .where({ token_hash: tokenHash })
            .whereNull('used_at')
            .andWhere('expires_at', '>', new Date())
            .first();

        if (!resetRequest) {
            return res.status(400).send(
                'Lien ket khoi phuc mat khau khong hop le hoac da het han!'
            );
        }

        // Ma hoa mat khau moi
        const passwordHash = await bcrypt.hash(password, 10);

        // Cap nhat mat khau va danh dau token da su dung
        await db.transaction(async (trx) => {

            await trx('users')
                .where({ id: resetRequest.user_id })
                .update({
                    password_hash: passwordHash,
                    updated_at: new Date()
                });

            await trx('password_resets')
                .where({ id: resetRequest.id })
                .whereNull('used_at')
                .update({
                    used_at: new Date(),
                    updated_at: new Date()
                });
        });

        return res.render(resetSuccessView);

    } catch (error) {
        console.error('Loi dat lai mat khau:', error);

        return res.status(500).render(resetPasswordView, {
            token: req.params.token,
            error: 'Dat lai mat khau that bai. Vui long thu lai!'
        });
    }
}

// Hien thi giao dien dat lai mat khau thanh cong
export function showResetSuccess(req, res) {
    return res.render(resetSuccessView);
}
