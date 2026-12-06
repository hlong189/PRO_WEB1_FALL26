const db = require('../../../config/db');

exports.findAll = async ({ stationId } = {}) => {
  const params = [];
  let sql = `
    SELECT st.id, st.station_id, s.name AS station_name, st.name, st.province, st.address, st.stop_type, st.status
    FROM stops st
    JOIN stations s ON st.station_id = s.id
  `;
  if (stationId) {
    params.push(stationId);
    sql += ` WHERE st.station_id = $1`;
  }
  sql += ` ORDER BY st.id DESC`;
  const { rows } = await db.query(sql, params);
  return rows;
};

exports.insert = async ({ station_id, name, province, address, stop_type, status }) => {
  const { rows } = await db.query(
    `INSERT INTO stops (station_id, name, province, address, stop_type, status)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, station_id, name, province, address, stop_type, status`,
    [station_id, name, province, address, stop_type, status]
  );
  return rows[0];
};

exports.update = async (id, { station_id, name, province, address, stop_type, status }) => {
  const { rows } = await db.query(
    `UPDATE stops SET station_id = $1, name = $2, province = $3, address = $4, stop_type = $5, status = $6
     WHERE id = $7
     RETURNING id, station_id, name, province, address, stop_type, status`,
    [station_id, name, province, address, stop_type, status, id]
  );
  return rows[0] || null;
};

exports.remove = async (id) => {
  const { rowCount } = await db.query(`DELETE FROM stops WHERE id = $1`, [id]);
  return rowCount > 0;
};