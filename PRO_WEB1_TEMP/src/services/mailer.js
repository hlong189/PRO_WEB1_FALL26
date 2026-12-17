'use strict';
const nodemailer = require('nodemailer');
const config = require('../config/env');
const db = require('../config/db');

let transporter;
function getTransporter() {
  if (transporter) return transporter;
  transporter =
    config.mail.transport === 'smtp'
      ? nodemailer.createTransport({ host: config.mail.host, port: config.mail.port, secure: Number(config.mail.port) === 465, auth: config.mail.user ? { user: config.mail.user, pass: config.mail.password } : undefined })
      : nodemailer.createTransport({ jsonTransport: true });
  return transporter;
}

/**
 * Gửi email và ghi email_logs. KHÔNG ném lỗi (không để lỗi email làm hỏng nghiệp vụ); trả { ok, error }.
 * @param {{to:string, subject:string, html:string, text?:string, type:'verify_email'|'reset_password'|'ticket'|'other',
 *          userId?:number, bookingId?:number, attachments?:Array}} m
 */
async function sendMail(m) {
  let ok = false, error = null;
  try {
    const info = await getTransporter().sendMail({ from: config.mail.from, to: m.to, subject: m.subject, html: m.html, text: m.text, attachments: m.attachments });
    ok = true;
    if (config.mail.transport !== 'smtp' && !config.isTest) console.log(`[mail:json] → ${m.to} | ${m.subject}`);
    void info;
  } catch (e) {
    error = e.message;
    console.error('[mail] gửi thất bại:', e.message);
  }
  try {
    await db.query(
      `INSERT INTO email_logs (user_id, booking_id, to_email, email_type, status, error_message, sent_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [m.userId || null, m.bookingId || null, m.to, m.type || 'other', ok ? 'sent' : 'failed', error, ok ? new Date() : null]
    );
  } catch (e) {
    console.error('[mail] ghi email_logs lỗi:', e.message);
  }
  return { ok, error };
}

/** Khung HTML email đơn giản, thống nhất thương hiệu. */
function layout(title, bodyHtml) {
  return `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#1B2433">
  <div style="background:#12305A;color:#fff;padding:16px 20px;border-radius:12px 12px 0 0;font-weight:bold">${config.appName}</div>
  <div style="border:1px solid #DDE3EC;border-top:0;padding:20px;border-radius:0 0 12px 12px">
  <h2 style="margin-top:0;color:#12305A">${title}</h2>${bodyHtml}
  <p style="color:#5B6678;font-size:12px;margin-top:24px">Hotline ${config.hotline}. Email này được gửi tự động, vui lòng không trả lời.</p></div></div>`;
}

<<<<<<< HEAD
module.exports = { sendMail, layout };
=======
/** Kiểm tra kết nối SMTP lúc khởi động và ghi log rõ ràng để dễ chẩn đoán. */
async function verifyMail() {
  if (config.mail.transport !== 'smtp') return console.warn('[mail] MAIL_TRANSPORT=json: email chỉ được in ra log, KHÔNG gửi đi. Đặt MAIL_TRANSPORT=smtp để gửi thật.');
  try {
    await getTransporter().verify();
    console.log(`[mail] SMTP sẵn sàng: ${config.mail.host}:${config.mail.port}${config.mail.user ? ' (đăng nhập ' + config.mail.user + ')' : ''}`);
  } catch (e) {
    console.error(`[mail] KHÔNG kết nối được SMTP ${config.mail.host}:${config.mail.port} – ${e.message}`);
  }
}

module.exports = { sendMail, layout, verifyMail };
>>>>>>> 440519b (Cap nhat source code moi)
