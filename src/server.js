const config = require('./config');
const { createApp } = require('./app');
const { pool } = require('./config/db');

async function start() {
  // Hủy các session cũ mỗi khi server khởi động để lần chạy Docker mới yêu cầu đăng nhập lại.
  await pool.query('DELETE FROM sessions');

  const app = createApp();
  const server = app.listen(config.port, () => console.log(`Server chạy tại ${config.baseUrl} (${config.env})`));
  require('./services/mailer').verifyMail();
  require('./modules/bookings/bookings.jobs').start();

  // Tắt êm khi Docker dừng container
  for (const sig of ['SIGTERM', 'SIGINT']) {
    process.on(sig, () => server.close(() => pool.end().then(() => process.exit(0))));
  }
}

start().catch((error) => {
  console.error('Không thể khởi động server:', error);
  pool.end().finally(() => process.exit(1));
});
