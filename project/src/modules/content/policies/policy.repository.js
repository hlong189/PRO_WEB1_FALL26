const db = require('../../../config/db');

exports.findAll = async () => {
  const { rows } = await db.query(`SELECT id, policy_type, title, content, updated_at FROM policies ORDER BY id ASC`);
  return rows;
};

exports.upsert = async (policyType, { title, content }) => {
  const { rows } = await db.query(
    `INSERT INTO policies (policy_type, title, content)
     VALUES ($1, $2, $3)
     ON CONFLICT (policy_type) DO UPDATE SET title = EXCLUDED.title, content = EXCLUDED.content
     RETURNING id, policy_type, title, content, updated_at`,
    [policyType, title, content]
  );
  return rows[0];
};