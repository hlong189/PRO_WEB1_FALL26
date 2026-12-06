/* npm run seed  -  chạy theo thứ tự 01..05 (DESIGN 4.1). Chạy lại được nhiều lần: xóa sạch rồi nạp lại.
   CHỈ dùng cho môi trường dev/demo. */
require('dotenv').config();
const { Pool } = require('pg');
const config = require('../../src/config');

const FILES = ['01-users', '02-catalog', '03-content', '04-trips', '05-bookings'];

(async () => {
  if (config.isProd && process.env.ALLOW_SEED !== 'true') {
    console.error('Từ chối seed ở production (đặt ALLOW_SEED=true nếu thật sự muốn).'); process.exit(1);
  }
  const pool = new Pool(config.db);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`TRUNCATE check_ins, tickets, payments, booking_items, trip_seats, bookings, trip_staff, trip_stops,
      trips, seats, buses, route_stops, routes, stops, stations, cancellation_rules, news, promotions, faqs, policies,
      email_logs, chatbot_messages, chatbot_conversations, email_verifications, password_resets, users RESTART IDENTITY CASCADE`);
    const ctx = {};
    for (const f of FILES) {
      await require(`./${f}`)(client, ctx);
      console.log(`✔ seed ${f}`);
    }
    await client.query('COMMIT');
    console.log('Seed hoàn tất. Tài khoản demo (mật khẩu: Password123): admin@bus.test, staff1@bus.test, staff2@bus.test, customer1@bus.test');
  } catch (e) {
    await client.query('ROLLBACK'); console.error('Seed lỗi:', e.message); process.exitCode = 1;
  } finally { client.release(); await pool.end(); }
})();
