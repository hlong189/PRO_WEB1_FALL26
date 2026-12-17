const config = require('./config');
const { createApp } = require('./app');
const { pool } = require('./config/db');

const app = createApp();
const server = app.listen(config.port, () => console.log(`Server chạy tại ${config.baseUrl} (${config.env})`));
<<<<<<< HEAD
=======
require('./services/mailer').verifyMail();
>>>>>>> 440519b (Cap nhat source code moi)

require('./modules/bookings/bookings.jobs').start();

// Tắt êm khi Docker dừng container
for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => server.close(() => pool.end().then(() => process.exit(0))));
}
