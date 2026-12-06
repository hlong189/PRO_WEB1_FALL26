const db = require('../../../config/db');

exports.findAll = async (onlyPublished = false) => {
  let sql = `SELECT id, title, slug, thumbnail, summary, content, status, published_at, created_at FROM news`;
  if (onlyPublished) sql += ` WHERE status = 'published'`;
  sql += ` ORDER BY published_at DESC`;
  const { rows } = await db.query(sql);
  return rows;
};

exports.insert = async ({ title, slug, thumbnail, summary, content, status }) => {
  const { rows } = await db.query(
    `INSERT INTO news (title, slug, thumbnail, summary, content, status)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, title, slug, status, published_at`,
    [title, slug, thumbnail || null, summary || null, content, status]
  );
  return rows[0];
};

exports.update = async (id, { title, slug, thumbnail, summary, content, status }) => {
  const { rows } = await db.query(
    `UPDATE news SET title = $1, slug = $2, thumbnail = $3, summary = $4, content = $5, status = $6
     WHERE id = $7
     RETURNING id, title, slug, status, published_at`,
    [title, slug, thumbnail || null, summary || null, content, status, id]
  );
  return rows[0] || null;
};

exports.remove = async (id) => {
  const { rowCount } = await db.query(`DELETE FROM news WHERE id = $1`, [id]);
  return rowCount > 0;
};