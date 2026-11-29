
import db from '../../ss1-đk/config/database.js';
import { sendEmail } from '../config/mailer.js';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Duong dan den giao dien
const successView = path.resolve(
    __dirname,
    '../views/email/verify-success.ejs'
);

const errorView = path.resolve(
    __dirname,
    '../views/email/verify-error.ejs'
);

// Tao va gui email xac thuc
export async function sendVerificationEmail(userId, email) {
    try {
        // Tao token ngau nhien
        const token = crypto.randomBytes(32).toString('hex');

        // Bam token truoc khi luu database
        const tokenHash = crypto
            .createHash('sha256')
            .update(token)
            .digest('hex');

        // Token co hieu luc trong 24 gio
        const expiresAt = new Date(
            Date.now() + 24 * 60 * 60 * 1000
        );

        // Luu token vao database
        await db('email_verifications').insert({
            user_id: userId,
            token_hash: tokenHash,
            expires_at: expiresAt,
            used_at: null
        });

        // Tao duong link xac thuc
        const verifyUrl =
            `${process.env.APP_URL}/verify-email/${token}`;

        // Noi dung email
        const html = `
            <div style="font-family: Arial; padding: 20px;">
                <h2>Bus Ticket Booking</h2>

                <p>Cam on ban da dang ky tai khoan.</p>

                <p>
                    Vui long nhan vao nut ben duoi
                    de xac thuc email cua ban.
                </p>

                <a href="${verifyUrl}"
                   style="
                       display: inline-block;
                       padding: 12px 20px;
                       background: #007bff;
                       color: white;
                       text-decoration: none;
                       border-radius: 5px;
                   ">
                    Xac thuc email
                </a>

                <p>Link co hieu luc trong 24 gio.</p>

                <p>
                    Neu ban khong dang ky tai khoan,
                    vui long bo qua email nay.
                </p>
            </div>
        `;

        // Gui email
        const sent = await sendEmail(
            email,
            'Xac thuc tai khoan Bus Ticket Booking',
            html
        );

        // Neu gui that bai thi xoa token vua tao
        if (!sent) {
            await db('email_verifications')
                .where({ token_hash: tokenHash })
                .del();

            return false;
        }

        return true;

    } catch (error) {
        console.error('Loi gui email xac thuc:', error);
        return false;
    }
}

// Xac thuc email khi nguoi dung nhan vao link
export async function verifyEmail(req, res) {
    try {
        const { token } = req.params;

        // Bam token de doi chieu database
        const tokenHash = crypto
            .createHash('sha256')
            .update(token)
            .digest('hex');

        // Tim token chua su dung
        const verification = await db('email_verifications')
            .where({
                token_hash: tokenHash,
                used_at: null
            })
            .first();

        // Kiem tra token
        if (!verification) {
            return res.status(400).render(errorView, {
                message: 'Link xac thuc khong hop le hoac da duoc su dung!'
            });
        }

        // Kiem tra thoi han
        if (new Date(verification.expires_at) < new Date()) {
            return res.status(400).render(errorView, {
                message: 'Link xac thuc da het han. Vui long yeu cau gui lai email!'
            });
        }

        // Cap nhat trang thai tai khoan
        await db.transaction(async (trx) => {
            // Kich hoat tai khoan
            await trx('users')
                .where({ id: verification.user_id })
                .update({
                    is_verified: true,
                    updated_at: trx.fn.now()
                });

            // Danh dau token da su dung
            await trx('email_verifications')
                .where({
                    id: verification.id,
                    used_at: null
                })
                .update({
                    used_at: trx.fn.now()
                });
        });

        return res.render(successView);

    } catch (error) {
        console.error('Loi xac thuc email:', error);

        return res.status(500).render(errorView, {
            message: 'Co loi xay ra khi xac thuc email!'
        });
    }
}
