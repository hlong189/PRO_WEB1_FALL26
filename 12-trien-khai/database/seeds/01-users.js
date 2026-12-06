const bcrypt = require('bcrypt');
module.exports = async (c, ctx) => {
  const hash = await bcrypt.hash('Password123', 10);
  const users = [
    ['Quản trị viên', 'admin@bus.test', '0900000001', 'admin'],
    ['Nhân viên Một', 'staff1@bus.test', '0900000002', 'staff'],
    ['Nhân viên Hai', 'staff2@bus.test', '0900000003', 'staff'],
    ['Khách Một', 'customer1@bus.test', '0911111111', 'customer'],
    ['Khách Hai', 'customer2@bus.test', '0922222222', 'customer'],
    ['Khách Ba', 'customer3@bus.test', '0933333333', 'customer'],
  ];
  ctx.users = {};
  for (const [name, email, phone, role] of users) {
    const { rows } = await c.query(
      `INSERT INTO users (full_name, email, phone, password_hash, role, email_verified_at)
       VALUES ($1,$2,$3,$4,$5, now()) RETURNING id`, [name, email, phone, hash, role]);
    ctx.users[email.split('@')[0]] = rows[0].id;
  }
};
