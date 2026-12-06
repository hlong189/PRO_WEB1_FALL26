const db = require('../../../config/db');

exports.findAll = async ({ search = '', status } = {}) => {
  const params = [`%${search.trim()}%`];
  let sql = `
    SELECT id, name, province, address, phone, status, created_at, updated_at
    FROM stations
    WHERE (name ILIKE $1 OR province ILIKE $1)
  `;
  if (status) {
    params.push(status);
    sql += ` AND status = $${params.length}`;
  }
  sql += ` ORDER BY id DESC`;
  const { rows } = await db.query(sql, params);
  return rows;
};

exports.suggest = async (keyword) => {
  const { rows } = await db.query(
    `SELECT id, name, province
     FROM stations
     WHERE status = 'active' AND (name ILIKE $1 OR province ILIKE $1)
     ORDER BY name ASC
     LIMIT 8`,
    [`%${keyword.trim()}%`]
  );
  return rows;
};

exports.insert = async ({ name, province, address, phone, status }) => {
  const { rows } = await db.query(
    `INSERT INTO stations (name, province, address, phone, status)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, name, province, address, phone, status`,
    [name, province, address, phone || null, status]
  );
  return rows[0];
};

exports.update = async (id, { name, province, address, phone, status }) => {
  const { rows } = await db.query(
    `UPDATE stations SET name = $1, province = $2, address = $3, phone = $4, status = $5
     WHERE id = $6
     RETURNING id, name, province, address, phone, status`,
    [name, province, address, phone || null, status, id]
  );
  return rows[0] || null;
};

exports.remove = async (id) => {
  const { rowCount } = await db.query(`DELETE FROM stations WHERE id = $1`, [id]);
  return rowCount > 0;
};