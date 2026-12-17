const db = require('../../../config/db');

exports.findAll = async () => {
  const { rows } = await db.query(`
    SELECT b.id, b.license_plate, b.bus_type, b.seat_layout_id, b.brand, b.status,
           sl.name AS layout_name, sl.total_seats, sl.total_floors
    FROM buses b
    JOIN seat_layouts sl ON b.seat_layout_id = sl.id
    ORDER BY b.id DESC
  `);
  return rows;
};

exports.findById = async (id) => {
  const { rows } = await db.query(
    `SELECT id, license_plate, bus_type, seat_layout_id, brand, status FROM buses WHERE id = $1`,
    [id]
  );
  return rows[0] || null;
};

/* Mỗi xe có sơ đồ ghế riêng (seats.bus_id chỉ trỏ tới một xe): sao chép sơ đồ được chọn làm bản riêng cho xe mới. */
exports.insert = async ({ license_plate, bus_type, seat_layout_id, brand, status }) => db.withTransaction(async (client) => {
  const copy = await client.query(
    `INSERT INTO seat_layouts (name, total_floors, total_rows, total_cols, total_seats, description)
     SELECT name || ' – ' || $2::text, total_floors, total_rows, total_cols, total_seats, 'bus-copy' FROM seat_layouts WHERE id = $1 RETURNING id`,
    [seat_layout_id, license_plate]);
  if (!copy.rows[0]) { const e = new Error('Sơ đồ ghế không tồn tại'); e.status = 404; throw e; }
  await client.query(
    `INSERT INTO seats (layout_id, seat_code, floor, row_idx, col_idx, seat_type, price_surcharge)
     SELECT $2, seat_code, floor, row_idx, col_idx, seat_type, price_surcharge FROM seats WHERE layout_id = $1`,
    [seat_layout_id, copy.rows[0].id]);
  const { rows } = await client.query(
    `INSERT INTO buses (license_plate, bus_type, seat_layout_id, brand, status)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, license_plate, bus_type, seat_layout_id, brand, status`,
    [license_plate, bus_type, copy.rows[0].id, brand || null, status]);
  return rows[0];
});

exports.update = async (id, { license_plate, bus_type, seat_layout_id, brand, status }) => {
  const { rows } = await db.query(
    `UPDATE buses SET license_plate = $1, bus_type = $2, seat_layout_id = $3, brand = $4, status = $5
     WHERE id = $6
     RETURNING id, license_plate, bus_type, seat_layout_id, brand, status`,
    [license_plate, bus_type, seat_layout_id, brand || null, status, id]
  );
  return rows[0] || null;
};

exports.remove = async (id) => {
  const used = await db.query(`SELECT count(*)::int AS n FROM trips WHERE bus_id = $1`, [id]);
  if (used.rows[0].n > 0) {
    const e = new Error(`Xe đang được ${used.rows[0].n} chuyến xe sử dụng. Hãy xóa các chuyến đó hoặc đổi trạng thái xe sang ngừng hoạt động.`);
    e.status = 409; throw e;
  }
  // Ghế gắn riêng với xe nên được xóa cùng xe
  return db.withTransaction(async (client) => {
    const bus = await client.query(`SELECT seat_layout_id FROM buses WHERE id = $1`, [id]);
    await client.query(`DELETE FROM seats WHERE bus_id = $1`, [id]);
    const { rowCount } = await client.query(`DELETE FROM buses WHERE id = $1`, [id]);
    if (bus.rows[0]) { // xóa luôn bản sao sơ đồ ghế riêng của xe (nếu không xe nào khác dùng)
      await client.query(`DELETE FROM seats WHERE layout_id = $1 AND NOT EXISTS (SELECT 1 FROM buses WHERE seat_layout_id = $1)
        AND EXISTS (SELECT 1 FROM seat_layouts WHERE id = $1 AND description = 'bus-copy')`, [bus.rows[0].seat_layout_id]);
      await client.query(`DELETE FROM seat_layouts WHERE id = $1 AND description = 'bus-copy' AND NOT EXISTS (SELECT 1 FROM buses WHERE seat_layout_id = $1)`, [bus.rows[0].seat_layout_id]);
    }
    return rowCount > 0;
  });
};