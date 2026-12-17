/* modules/trips - TV3 sở hữu. BẢN TỐI THIỂU: hàm tìm chuyến cho chatbot + chuyến của staff. */
const { query } = require('../../config/db');
const { TZ } = require('../../utils/datetime');

/**
 * Tìm chuyến theo tỉnh đi/đến + ngày (giờ VN). Chỉ chuyến `active`, chưa quá giờ khởi hành,
 * còn đủ ghế trống. Ghế `held` đã hết hạn tính là trống (kiểm tra lười, DESIGN 7.7).
 */
async function searchTrips({ departureProvince, arrivalProvince, date, passengers = 1, limit = 5 }) {
  const { rows } = await query(
    `SELECT t.id, r.name AS route_name, os.name AS departure_station, os.province AS departure_province,
            ds.name AS arrival_station, ds.province AS arrival_province,
            t.departure_at, t.arrival_at, t.base_price AS price, bus.bus_type,
            (SELECT count(*)::int FROM trip_seats ts WHERE ts.trip_id = t.id AND
               (ts.status = 'available' OR (ts.status = 'held' AND ts.held_until < now()))) AS available_seats
       FROM trips t
       JOIN routes r ON r.id = t.route_id
       JOIN stations os ON os.id = r.origin_station_id
       JOIN stations ds ON ds.id = r.destination_station_id
       JOIN buses bus ON bus.id = t.bus_id
      WHERE t.status = 'active' AND t.departure_at > now()
        AND os.province = $1 AND ds.province = $2
        AND t.departure_at >= ($3::date)::timestamp AT TIME ZONE '${TZ}'
        AND t.departure_at <  (($3::date) + 1)::timestamp AT TIME ZONE '${TZ}'
        AND (SELECT count(*) FROM trip_seats ts WHERE ts.trip_id = t.id AND
               (ts.status = 'available' OR (ts.status = 'held' AND ts.held_until < now()))) >= $4
      ORDER BY t.departure_at LIMIT $5`,
    [departureProvince, arrivalProvince, date, passengers, limit]);
  return rows;
}

/** Chuyến staff được phân công (admin thấy tất cả), từ hôm nay trở đi (API 6.4). */
async function listStaffTrips(user, { limit = 50 } = {}) {
  const isAdmin = user.role === 'admin';
  const { rows } = await query(
    `SELECT t.id, r.name AS route_name, t.departure_at, t.arrival_at, t.status, bus.license_plate,
            (SELECT count(*)::int FROM tickets tk JOIN booking_items bi ON bi.id = tk.booking_item_id
               JOIN bookings b ON b.id = bi.booking_id
              WHERE b.trip_id = t.id AND tk.status IN ('valid','checked_in')) AS ticket_count,
            (SELECT count(*)::int FROM tickets tk JOIN booking_items bi ON bi.id = tk.booking_item_id
               JOIN bookings b ON b.id = bi.booking_id
              WHERE b.trip_id = t.id AND tk.status = 'checked_in') AS checked_in_count
       FROM trips t JOIN routes r ON r.id = t.route_id JOIN buses bus ON bus.id = t.bus_id
      WHERE t.status IN ('active','departed')
        AND t.departure_at >= date_trunc('day', now() AT TIME ZONE '${TZ}') AT TIME ZONE '${TZ}'
        AND ($1::boolean OR EXISTS (SELECT 1 FROM trip_staff s WHERE s.trip_id = t.id AND s.user_id = $2))
      ORDER BY t.departure_at LIMIT $3`, [isAdmin, user.id, limit]);
  return rows;
}

/** Staff* (API 3.3): staff được phân công chuyến đó hoặc admin. */
async function isStaffAssigned(tripId, userId) {
  const { rows } = await query(
    `SELECT 1 FROM trip_staff WHERE trip_id = $1 AND user_id = $2`, [tripId, userId]);
  return rows.length > 0;
}

async function getTripBasic(tripId, db = { query }) {
  const { rows } = await db.query(
    `SELECT t.id, t.status, t.departure_at, t.arrival_at, r.name AS route_name
       FROM trips t JOIN routes r ON r.id = t.route_id WHERE t.id = $1`, [tripId]);
  return rows[0] || null;
}

module.exports = { searchTrips, listStaffTrips, isStaffAssigned, getTripBasic };
