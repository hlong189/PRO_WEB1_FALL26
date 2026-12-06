const db = require('../../../config/db');

exports.findAll = async (onlyActive = false) => {
  let sql = `SELECT id, min_hours_before_departure, refund_percent, description, is_active FROM cancellation_rules`;
  if (onlyActive) sql += ` WHERE is_active = TRUE`;
  sql += ` ORDER BY min_hours_before_departure DESC`;
  const { rows } = await db.query(sql);
  return rows;
};

exports.insert = async ({ min_hours_before_departure, refund_percent, description, is_active }) => {
  const { rows } = await db.query(
    `INSERT INTO cancellation_rules (min_hours_before_departure, refund_percent, description, is_active)
     VALUES ($1, $2, $3, $4)
     RETURNING id, min_hours_before_departure, refund_percent, description, is_active`,
    [min_hours_before_departure, refund_percent, description, is_active]
  );
  return rows[0];
};

exports.update = async (id, { min_hours_before_departure, refund_percent, description, is_active }) => {
  const { rows } = await db.query(
    `UPDATE cancellation_rules
     SET min_hours_before_departure = $1, refund_percent = $2, description = $3, is_active = $4
     WHERE id = $5
     RETURNING id, min_hours_before_departure, refund_percent, description, is_active`,
    [min_hours_before_departure, refund_percent, description, is_active, id]
  );
  return rows[0] || null;
};

exports.remove = async (id) => {
  const { rowCount } = await db.query(`DELETE FROM cancellation_rules WHERE id = $1`, [id]);
  return rowCount > 0;
};