const db = require('../../../config/db');

exports.findAll = async () => {
  const { rows } = await db.query(`
    SELECT id, code, title, discount_type, discount_value, max_discount_amount,
           min_order_amount, start_date, end_date, usage_limit, used_count, status
    FROM promotions
    ORDER BY id DESC
  `);
  return rows;
};

exports.findActiveByCode = async (code) => {
  const { rows } = await db.query(
    `SELECT id, code, title, discount_type, discount_value, max_discount_amount,
            min_order_amount, start_date, end_date, usage_limit, used_count, status
     FROM promotions
     WHERE code = $1 AND status = 'active' AND start_date <= now() AND end_date >= now() AND used_count < usage_limit`,
    [code.trim().toUpperCase()]
  );
  return rows[0] || null;
};

exports.insert = async (data) => {
  const { rows } = await db.query(
    `INSERT INTO promotions (code, title, discount_type, discount_value, max_discount_amount, min_order_amount, start_date, end_date, usage_limit, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING id, code, title, discount_type, discount_value, start_date, end_date, usage_limit, status`,
    [data.code, data.title, data.discount_type, data.discount_value, data.max_discount_amount || null, data.min_order_amount, data.start_date, data.end_date, data.usage_limit, data.status]
  );
  return rows[0];
};

exports.update = async (id, data) => {
  const { rows } = await db.query(
    `UPDATE promotions
     SET code = $1, title = $2, discount_type = $3, discount_value = $4, max_discount_amount = $5,
         min_order_amount = $6, start_date = $7, end_date = $8, usage_limit = $9, status = $10
     WHERE id = $11
     RETURNING id, code, title, discount_type, discount_value, start_date, end_date, usage_limit, status`,
    [data.code, data.title, data.discount_type, data.discount_value, data.max_discount_amount || null, data.min_order_amount, data.start_date, data.end_date, data.usage_limit, data.status, id]
  );
  return rows[0] || null;
};

exports.remove = async (id) => {
  const { rowCount } = await db.query(`DELETE FROM promotions WHERE id = $1`, [id]);
  return rowCount > 0;
};