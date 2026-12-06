require('dotenv').config();
const app = require('./app');
const db = require('./config/db');

const PORT = process.env.PORT || 3000;

(async () => {
  try {
    await db.query('SELECT 1');
    console.log('✅ Kết nối PostgreSQL thành công.');
    app.listen(PORT, () => {
      console.log(`🚀 Server chạy tại http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('❌ Không thể kết nối PostgreSQL:', err.message);
    process.exit(1);
  }
})();