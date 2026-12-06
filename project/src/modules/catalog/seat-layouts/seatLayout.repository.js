const db = require('../../../config/db');

exports.findAll = async () => {
  const { rows } = await db.query(`
    SELECT id, name, total_floors, total_rows, total_cols, total_seats, description, created_at
    FROM seat_layouts
    ORDER BY id DESC
  `);
  return rows;
};

exports.findByIdWithSeats = async (id) => {
  const layoutRes = await db.query(
    `SELECT id, name, total_floors, total_rows, total_cols, total_seats, description
     FROM seat_layouts WHERE id = $1`,
    [id]
  );
  if (!layoutRes.rows.length) return null;

  const seatsRes = await db.query(
    `SELECT id, layout_id, seat_code, floor, row_idx, col_idx, seat_type, price_surcharge, is_active
     FROM seats
     WHERE layout_id = $1
     ORDER BY floor ASC, row_idx ASC, col_idx ASC`,
    [id]
  );
  return { ...layoutRes.rows[0], seats: seatsRes.rows };
};

exports.insertWithSeats = async (client, data) => {
  const { rows } = await client.query(
    `INSERT INTO seat_layouts (name, total_floors, total_rows, total_cols, total_seats, description)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, name, total_floors, total_rows, total_cols, total_seats, description`,
    [data.name, data.total_floors, data.total_rows, data.total_cols, data.seats.length, data.description || null]
  );
  const layout = rows[0];

  const values = [];
  const placeholders = data.seats.map((s, idx) => {
    const base = idx * 7;
    values.push(layout.id, s.seat_code, s.floor, s.row_idx, s.col_idx, s.seat_type, s.price_surcharge);
    return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7})`;
  }).join(', ');

  await client.query(
    `INSERT INTO seats (layout_id, seat_code, floor, row_idx, col_idx, seat_type, price_surcharge)
     VALUES ${placeholders}`,
    values
  );
  return layout;
};

exports.remove = async (id) => {
  const { rowCount } = await db.query(`DELETE FROM seat_layouts WHERE id = $1`, [id]);
  return rowCount > 0;
};