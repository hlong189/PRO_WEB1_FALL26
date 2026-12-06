const db = require('../../../config/db');

const insertStopsBatch = async (client, routeId, stops) => {
  if (!stops || stops.length === 0) return;
  const values = [];
  const placeholders = stops.map((s, idx) => {
    const base = idx * 6;
    values.push(routeId, s.stop_id, idx + 1, s.arrival_offset_mins, s.stop_type, s.is_customer_selectable);
    return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6})`;
  }).join(', ');

  await client.query(
    `INSERT INTO route_stops (route_id, stop_id, stop_order, arrival_offset_mins, stop_type, is_customer_selectable)
     VALUES ${placeholders}`,
    values
  );
};

exports.findAll = async () => {
  const { rows } = await db.query(`
    SELECT r.id, r.code, r.origin_station_id, r.destination_station_id,
           s1.name AS origin_station_name, s1.province AS origin_province,
           s2.name AS destination_station_name, s2.province AS destination_province,
           r.distance_km, r.estimated_duration_mins, r.base_price, r.status,
           COALESCE(
             (SELECT json_agg(
               json_build_object(
                 'id', rs.id,
                 'stop_id', rs.stop_id,
                 'stop_name', st.name,
                 'address', st.address,
                 'stop_order', rs.stop_order,
                 'arrival_offset_mins', rs.arrival_offset_mins,
                 'stop_type', rs.stop_type,
                 'is_customer_selectable', rs.is_customer_selectable
               ) ORDER BY rs.stop_order ASC
             )
             FROM route_stops rs
             JOIN stops st ON rs.stop_id = st.id
             WHERE rs.route_id = r.id), '[]'
           ) AS stops
    FROM routes r
    JOIN stations s1 ON r.origin_station_id = s1.id
    JOIN stations s2 ON r.destination_station_id = s2.id
    ORDER BY r.id DESC
  `);
  return rows;
};

exports.findStopsByRouteId = async (routeId, onlySelectable = true) => {
  let sql = `
    SELECT rs.id, rs.route_id, rs.stop_id, st.name AS stop_name, st.province, st.address,
           rs.stop_order, rs.arrival_offset_mins, rs.stop_type, rs.is_customer_selectable
    FROM route_stops rs
    JOIN stops st ON rs.stop_id = st.id
    WHERE rs.route_id = $1
  `;
  if (onlySelectable) sql += ` AND rs.is_customer_selectable = TRUE`;
  sql += ` ORDER BY rs.stop_order ASC`;
  const { rows } = await db.query(sql, [routeId]);
  return rows;
};

exports.insertWithStops = async (client, data) => {
  const { rows } = await client.query(
    `INSERT INTO routes (code, origin_station_id, destination_station_id, distance_km, estimated_duration_mins, base_price, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, code, origin_station_id, destination_station_id, distance_km, estimated_duration_mins, base_price, status`,
    [data.code, data.origin_station_id, data.destination_station_id, data.distance_km, data.estimated_duration_mins, data.base_price, data.status]
  );
  const route = rows[0];
  await insertStopsBatch(client, route.id, data.stops);
  return route;
};

exports.updateWithStops = async (client, id, data) => {
  const { rows } = await client.query(
    `UPDATE routes
     SET code = $1, origin_station_id = $2, destination_station_id = $3,
         distance_km = $4, estimated_duration_mins = $5, base_price = $6, status = $7
     WHERE id = $8
     RETURNING id, code, origin_station_id, destination_station_id, distance_km, estimated_duration_mins, base_price, status`,
    [data.code, data.origin_station_id, data.destination_station_id, data.distance_km, data.estimated_duration_mins, data.base_price, data.status, id]
  );
  if (!rows.length) return null;
  await client.query(`DELETE FROM route_stops WHERE route_id = $1`, [id]);
  await insertStopsBatch(client, id, data.stops);
  return rows[0];
};

exports.remove = async (id) => {
  const { rowCount } = await db.query(`DELETE FROM routes WHERE id = $1`, [id]);
  return rowCount > 0;
};