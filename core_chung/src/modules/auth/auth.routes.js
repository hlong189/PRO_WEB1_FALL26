/* modules/auth - TV1 sở hữu. BẢN TỐI THIỂU (login/logout/me) để TV5 kiểm thử có phân quyền. */
const express = require('express');
const bcrypt = require('bcrypt');
const Joi = require('joi');
const { query } = require('../../config/db');
const { validate } = require('../../middlewares/validate');
const { limiter } = require('../../middlewares/rateLimit');
const { sendSuccess, sendError } = require('../../utils/response');

const router = express.Router();
const loginSchema = Joi.object({ email: Joi.string().email({ tlds: { allow: false } }).required(), password: Joi.string().required() });

router.post('/auth/login', limiter({ windowMs: 15 * 60 * 1000, limit: 100 }), validate(loginSchema), async (req, res) => {
  const { email, password } = req.valid.body;
  const { rows } = await query(
    `SELECT id, full_name, email, role, status, password_hash, email_verified_at
       FROM users WHERE lower(email) = lower($1)`, [email]);
  const u = rows[0];
  const ok = u && await bcrypt.compare(password, u.password_hash);
  if (!ok) return sendError(res, 401, 'INVALID_CREDENTIALS', 'Sai email hoặc mật khẩu');
  if (!u.email_verified_at) return sendError(res, 403, 'EMAIL_NOT_VERIFIED', 'Email chưa được xác thực');
  if (u.status !== 'active') return sendError(res, 403, 'ACCOUNT_LOCKED', 'Tài khoản đã bị khóa');
  await new Promise((resolve, reject) => req.session.regenerate((e) => (e ? reject(e) : resolve())));
  req.session.user = { id: u.id, role: u.role };
  return sendSuccess(res, { user: { id: u.id, full_name: u.full_name, email: u.email, role: u.role } }, 'Đăng nhập thành công');
});

router.post('/auth/logout', (req, res) => {
  req.session.destroy(() => sendSuccess(res, null, 'Đã đăng xuất'));
});

router.get('/auth/me', (req, res) => sendSuccess(res, { user: req.user || null }, 'OK'));

module.exports = router;
