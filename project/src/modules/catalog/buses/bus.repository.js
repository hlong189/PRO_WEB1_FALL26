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

exports.insert = async ({ license_plate, bus_type, seat_layout_id, brand, status }) => {
  const { rows } = await db.query(
    `INSERT INTO buses (license_plate, bus_type, seat_layout_id, brand, status)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, license_plate, bus_type, seat_layout_id, brand, status`,
    [license_plate, bus_type, seat_layout_id, brand || null, status]
  );
  return rows[0];
};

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
  const { rowCount } = await db.query(`DELETE FROM buses WHERE id = $1`, [id]);
  return rowCount > 0;
};