require('dotenv').config();
const db = require('../../src/config/db');
const seedCatalog = require('./02-catalog');
const seedContent = require('./03-content');

(async () => {
  try {
    await db.withTransaction(async (client) => {
      console.log('Đang nạp dữ liệu mẫu catalog...');
      await seedCatalog(client);
      console.log('Đang nạp dữ liệu mẫu content...');
      await seedContent(client);
    });
    console.log('✅ Nạp toàn bộ dữ liệu mẫu thành công!');
    process.exit(0);
  } catch (err) {
    console.error('❌ Lỗi khi chạy seed:', err);
    process.exit(1);
  }
})();