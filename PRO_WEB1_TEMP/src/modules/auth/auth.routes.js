'use strict';
const express = require('express');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const Joi = require('joi');
const config = require('../../config');
const db = require('../../config/db');
const { limiter } = require('../../middlewares/rateLimit');
const { requireAuth, requireRole } = require('../../middlewares/auth');
const { sendMail, layout } = require('../../services/mailer');
const router = express.Router();
const registerSchema = Joi.object({ full_name: Joi.string().trim().min(2).max(150).required(), email: Joi.string().email({ tlds: { allow: false } }).max(255).required(), phone: Joi.string().trim().max(20).allow('', null), password: Joi.string().min(8).max(100).required() });
const loginSchema = Joi.object({ email: Joi.string().email({ tlds: { allow: false } }).required(), password: Joi.string().required() });
const tokenHash = (token) => crypto.createHash('sha256').update(token).digest('hex');
const api = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

async function sendVerification(user) {
  const token = crypto.randomBytes(32).toString('hex');
  await db.query(`UPDATE email_verifications SET used_at=now() WHERE user_id=$1 AND used_at IS NULL`, [user.id]);
  await db.query(`INSERT INTO email_verifications(user_id,token_hash,expires_at) VALUES($1,$2,now()+interval '24 hours')`, [user.id,tokenHash(token)]);
  const verifyUrl = `${config.baseUrl}/api/v1/auth/verify-email/${token}`;
<<<<<<< HEAD
  await sendMail({ to:user.email, subject:'Xác thực tài khoản Bus Ticket', html:layout('Xác thực email',`<p>Hoàn tất đăng ký bằng <a href="${verifyUrl}">đường dẫn xác thực email</a>. Đường dẫn có hiệu lực 24 giờ.</p>`), type:'verify_email', userId:user.id });
  return verifyUrl;
}
const devUrl = (url) => (config.env !== 'production' ? { verification_url: url } : {});
=======
  const mail = await sendMail({ to:user.email, subject:'Xác thực tài khoản Bus Ticket', html:layout('Xác thực email',`<p>Hoàn tất đăng ký bằng <a href="${verifyUrl}">đường dẫn xác thực email</a>. Đường dẫn có hiệu lực 24 giờ.</p>`), type:'verify_email', userId:user.id });
  return { url: verifyUrl, mail };
}
// Trả thêm thông tin gửi mail để giao diện báo lỗi rõ ràng (không lộ link xác thực ở production)
const devUrl = (v) => ({
  ...(config.env !== 'production' ? { verification_url: v.url } : {}),
  mail_sent: v.mail.ok,
  ...(v.mail.ok ? {} : { mail_error: v.mail.error }),
});
>>>>>>> 440519b (Cap nhat source code moi)

router.post('/auth/register', limiter({ limit: 8 }), api(async (req, res) => {
  const { error, value } = registerSchema.validate(req.body, { abortEarly: false, stripUnknown: true });
  if (error) return res.status(400).json({ success: false, message: 'Thông tin đăng ký không hợp lệ', errors: error.details.map((e) => ({ field: e.path.join('.'), message: e.message })) });
  const hash = await bcrypt.hash(value.password, 12);
  const existing = await db.one('SELECT id,email,email_verified_at FROM users WHERE lower(email)=lower($1)', [value.email]);
  if (existing) {
    if (existing.email_verified_at) return res.status(409).json({ success: false, code: 'EMAIL_EXISTS', message: 'Email này đã được đăng ký. Hãy đăng nhập, hoặc dùng "Quên mật khẩu" nếu bạn không nhớ mật khẩu.' });
    // Đăng ký trước đó chưa xác thực (vd thư không đến): cập nhật thông tin mới và gửi lại thư xác thực
    await db.query('UPDATE users SET full_name=$2, phone=COALESCE($3,phone), password_hash=$4 WHERE id=$1', [existing.id, value.full_name, value.phone || null, hash]);
<<<<<<< HEAD
    const url = await sendVerification(existing);
    return res.status(200).json({ success: true, message: 'Email này đã đăng ký trước đó nhưng chưa xác thực. Đã gửi lại thư xác thực, hãy kiểm tra hộp thư.', ...devUrl(url) });
  }
  const user = await db.one(`INSERT INTO users(full_name,email,phone,password_hash,role,status)
    VALUES($1,lower($2),$3,$4,'customer','active') RETURNING id,email`, [value.full_name,value.email,value.phone || null,hash]);
  const url = await sendVerification(user);
  return res.status(201).json({ success:true, message:'Đã tạo tài khoản. Hãy xác thực email trước khi đăng nhập.', ...devUrl(url) });
=======
    const v = await sendVerification(existing);
    return res.status(200).json({ success: true, message: 'Email này đã đăng ký trước đó nhưng chưa xác thực. Đã gửi lại thư xác thực, hãy kiểm tra hộp thư.', ...devUrl(v) });
  }
  const user = await db.one(`INSERT INTO users(full_name,email,phone,password_hash,role,status)
    VALUES($1,lower($2),$3,$4,'customer','active') RETURNING id,email`, [value.full_name,value.email,value.phone || null,hash]);
  const v = await sendVerification(user);
  return res.status(201).json({ success:true, message:'Đã tạo tài khoản. Hãy xác thực email trước khi đăng nhập.', ...devUrl(v) });
>>>>>>> 440519b (Cap nhat source code moi)
}));

router.post('/auth/resend-verification', limiter({ limit: 5 }), api(async (req, res) => {
  const { error, value } = Joi.object({ email: Joi.string().email({ tlds: { allow: false } }).required() }).validate(req.body);
  if (error) return res.status(400).json({ success: false, message: 'Email không hợp lệ' });
  const user = await db.one('SELECT id,email,email_verified_at FROM users WHERE lower(email)=lower($1)', [value.email]);
<<<<<<< HEAD
  let url;
  if (user && !user.email_verified_at) url = await sendVerification(user);
  // Trả lời giống nhau dù email có tồn tại hay không
  return res.json({ success: true, message: 'Nếu email này đã đăng ký và chưa xác thực, hệ thống vừa gửi lại thư xác thực.', ...(url ? devUrl(url) : {}) });
}));

router.get('/auth/verify-email/:token', api(async (req,res) => {
  const row = await db.one(`SELECT id,user_id FROM email_verifications WHERE token_hash=$1 AND used_at IS NULL AND expires_at>now()`,[tokenHash(req.params.token)]);
=======
  let v;
  if (user && !user.email_verified_at) v = await sendVerification(user);
  // Trả lời giống nhau dù email có tồn tại hay không
  return res.json({ success: true, message: 'Nếu email này đã đăng ký và chưa xác thực, hệ thống vừa gửi lại thư xác thực.', ...(v ? devUrl(v) : {}) });
}));

router.get('/auth/verify-email/:token', api(async (req,res) => {
  const row = await db.one(`SELECT ev.id,ev.user_id,u.email FROM email_verifications ev JOIN users u ON u.id=ev.user_id WHERE ev.token_hash=$1 AND ev.used_at IS NULL AND ev.expires_at>now()`,[tokenHash(req.params.token)]);
>>>>>>> 440519b (Cap nhat source code moi)
  if (!row) return res.redirect('/login?verify_error=1');
  await db.withTransaction(async (client) => {
    await client.query('UPDATE users SET email_verified_at=now() WHERE id=$1',[row.user_id]);
    await client.query('UPDATE email_verifications SET used_at=now() WHERE id=$1',[row.id]);
  });
<<<<<<< HEAD
  return res.redirect('/login?verified=1');
=======
  return res.redirect('/login?verified=1&email=' + encodeURIComponent(row.email));
>>>>>>> 440519b (Cap nhat source code moi)
}));

router.post('/auth/login', limiter({ limit: 12 }), api(async (req,res) => {
  const { error, value } = loginSchema.validate(req.body);
  if (error) return res.status(400).json({ success:false, message:'Email hoặc mật khẩu không hợp lệ' });
  const user = await db.one('SELECT id,full_name,email,phone,role,status,password_hash,email_verified_at FROM users WHERE lower(email)=lower($1)',[value.email]);
  if (!user || !(await bcrypt.compare(value.password,user.password_hash))) return res.status(401).json({ success:false,message:'Sai email hoặc mật khẩu' });
  if (!user.email_verified_at) return res.status(403).json({ success:false,message:'Vui lòng xác thực email trước khi đăng nhập' });
  if (user.status !== 'active') return res.status(403).json({ success:false,message:'Tài khoản đã bị khóa' });
  await new Promise((resolve,reject)=>req.session.regenerate((e)=>e?reject(e):resolve()));
  req.session.user = { id:user.id, role:user.role };
  return res.json({ success:true,message:'Đăng nhập thành công',data:{ user:{id:user.id,full_name:user.full_name,email:user.email,role:user.role} } });
}));
router.post('/auth/logout', (req,res)=>req.session.destroy(()=>res.json({success:true,message:'Đã đăng xuất'})));
router.get('/auth/me', (req,res)=>res.json({success:true,data:{user:req.user || null}}));

router.post('/auth/forgot-password', limiter({limit:5}), api(async(req,res)=>{
  const user=await db.one('SELECT id,email FROM users WHERE lower(email)=lower($1)',[String(req.body.email||'').trim()]);
  if(user){
    const token=crypto.randomBytes(32).toString('hex');
    await db.query(`INSERT INTO password_resets(user_id,token_hash,expires_at) VALUES($1,$2,now()+interval '1 hour')`,[user.id,tokenHash(token)]);
    const url=`${config.baseUrl}/reset-password?token=${token}`;
    await sendMail({to:user.email,subject:'Đặt lại mật khẩu',html:layout('Đặt lại mật khẩu',`<p><a href="${url}">Tạo mật khẩu mới</a> (hiệu lực trong 1 giờ).</p>`),type:'reset_password',userId:user.id});
    return res.json({success:true,message:'Nếu email tồn tại, hướng dẫn đặt lại mật khẩu đã được gửi.',...(config.env!=='production'?{reset_url:url}:{})});
  }
  return res.json({success:true,message:'Nếu email tồn tại, hướng dẫn đặt lại mật khẩu đã được gửi.'});
}));
router.post('/auth/reset-password', api(async(req,res)=>{
  const token=String(req.body.token||''); const password=String(req.body.password||'');
  if(password.length<8) return res.status(400).json({success:false,message:'Mật khẩu phải có ít nhất 8 ký tự'});
  const row=await db.one(`SELECT id,user_id FROM password_resets WHERE token_hash=$1 AND used_at IS NULL AND expires_at>now()`,[tokenHash(token)]);
  if(!row) return res.status(400).json({success:false,message:'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn'});
  await db.withTransaction(async(client)=>{
    await client.query('UPDATE users SET password_hash=$1,updated_at=now() WHERE id=$2',[await bcrypt.hash(password,12),row.user_id]);
    await client.query('UPDATE password_resets SET used_at=now() WHERE id=$1',[row.id]);
  });
  return res.json({success:true,message:'Đổi mật khẩu thành công'});
}));
module.exports = router;
