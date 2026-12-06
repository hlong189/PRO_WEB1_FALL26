const db = require('../../../config/db');

exports.findAll = async (onlyActive = false) => {
  let sql = `SELECT id, category, question, answer, display_order, is_active FROM faqs`;
  if (onlyActive) sql += ` WHERE is_active = TRUE`;
  sql += ` ORDER BY display_order ASC, id DESC`;
  const { rows } = await db.query(sql);
  return rows;
};

exports.insert = async ({ category, question, answer, display_order, is_active }) => {
  const { rows } = await db.query(
    `INSERT INTO faqs (category, question, answer, display_order, is_active)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, category, question, answer, display_order, is_active`,
    [category, question, answer, display_order, is_active]
  );
  return rows[0];
};

exports.update = async (id, { category, question, answer, display_order, is_active }) => {
  const { rows } = await db.query(
    `UPDATE faqs SET category = $1, question = $2, answer = $3, display_order = $4, is_active = $5
     WHERE id = $6
     RETURNING id, category, question, answer, display_order, is_active`,
    [category, question, answer, display_order, is_active, id]
  );
  return rows[0] || null;
};

exports.remove = async (id) => {
  const { rowCount } = await db.query(`DELETE FROM faqs WHERE id = $1`, [id]);
  return rowCount > 0;
};