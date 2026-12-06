/* Chức năng 9 - Thống kê vé: vé đã bán / hủy / check-in, đơn theo trạng thái, vé của từng chuyến (CHỈ ĐỌC) */
const { TZ } = require('../../utils/datetime');
const { FROM_TS, TO_TS, ROUTE, COUNTED_TRIPS, PAID } = require('../reports-common/reports.sql');

/** Vé bán = tickets valid/checked_in, tính theo ngày phát hành vé */
async function ticketCounts(db, { from, to, routeId }) {
  const { rows } = await db.query(
    `SELECT COUNT(*) FILTER (WHERE tk.status IN ('valid','checked_in'))::int AS sold,
            COUNT(*) FILTER (WHERE tk.status = 'checked_in')::int AS checked_in,
            COUNT(*) FILTER (WHERE tk.status = 'cancelled')::int AS cancelled
       FROM tickets tk
       JOIN booking_items bi ON bi.id = tk.booking_item_id
       JOIN bookings b ON b.id = bi.booking_id JOIN trips t ON t.id = b.trip_id
      WHERE tk.issued_at >= ${FROM_TS} AND tk.issued_at < ${TO_TS} AND ${ROUTE}`,
    [from, to, routeId]);
  return rows[0];
}

async function bookingStatusCounts(db, { from, to, routeId }) {
  const { rows } = await db.query(
    `SELECT b.status, COUNT(*)::int AS bookings
       FROM bookings b JOIN trips t ON t.id = b.trip_id
      WHERE b.created_at >= ${FROM_TS} AND b.created_at < ${TO_TS} AND ${ROUTE}
      GROUP BY b.status`, [from, to, routeId]);
  return rows;
}

async function bookingsSeries(db, { from, to, routeId, groupBy }) {
  const { rows } = await db.query(
    `WITH periods AS (
       SELECT generate_series(date_trunc($4::text, ($1::date)::timestamp),
                              date_trunc($4::text, ($2::date)::timestamp),
                              ('1 ' || $4::text)::interval) AS ps),
     agg AS (
       SELECT date_trunc($4::text, b.created_at AT TIME ZONE '${TZ}') AS ps,
              COUNT(*) FILTER (WHERE b.status = 'pending')::int AS pending,
              COUNT(*) FILTER (WHERE b.status = 'confirmed')::int AS confirmed,
              COUNT(*) FILTER (WHERE b.status = 'cancelled')::int AS cancelled,
              COUNT(*) FILTER (WHERE b.status = 'expired')::int AS expired,
              COALESCE(SUM((SELECT COUNT(*) FROM booking_items bi WHERE bi.booking_id = b.id))
                FILTER (WHERE b.status = 'confirmed'),0)::int AS tickets_sold
         FROM bookings b JOIN trips t ON t.id = b.trip_id
        WHERE b.created_at >= ${FROM_TS} AND b.created_at < ${TO_TS} AND ${ROUTE}
        GROUP BY 1)
     SELECT periods.ps::date::text AS period_start,
            COALESCE(agg.pending,0)::int AS pending, COALESCE(agg.confirmed,0)::int AS confirmed,
            COALESCE(agg.cancelled,0)::int AS cancelled, COALESCE(agg.expired,0)::int AS expired,
            COALESCE(agg.tickets_sold,0)::int AS tickets_sold
       FROM periods LEFT JOIN agg ON agg.ps = periods.ps ORDER BY periods.ps`,
    [from, to, routeId, groupBy]);
  return rows;
}

/** Hiệu suất từng chuyến, có phân trang */
async function tripPerformance(db, { from, to, routeId, limit, offset }) {
  const { rows } = await db.query(
    `SELECT t.id AS trip_id, r.name AS route_name, t.departure_at, t.status, bus.license_plate,
            COUNT(*) OVER()::int AS total_rows,
            (SELECT COUNT(*) FROM trip_seats s WHERE s.trip_id = t.id AND s.status <> 'unavailable')::int AS sellable,
            (SELECT COUNT(*) FROM trip_seats s WHERE s.trip_id = t.id AND s.status = 'booked')::int AS booked,
            (SELECT COUNT(*) FROM trip_seats s WHERE s.trip_id = t.id AND t.status = 'active'
               AND (s.status = 'available' OR (s.status = 'held' AND s.held_until < now())))::int AS available_seats,
            (SELECT COUNT(*) FROM tickets tk JOIN booking_items bi ON bi.id = tk.booking_item_id
               JOIN bookings b ON b.id = bi.booking_id
              WHERE b.trip_id = t.id AND tk.status IN ('valid','checked_in'))::int AS tickets_sold,
            (SELECT COUNT(*) FROM tickets tk JOIN booking_items bi ON bi.id = tk.booking_item_id
               JOIN bookings b ON b.id = bi.booking_id
              WHERE b.trip_id = t.id AND tk.status = 'checked_in')::int AS checked_in,
            (SELECT COALESCE(SUM(p.amount - p.refunded_amount),0) FROM payments p
               JOIN bookings b ON b.id = p.booking_id
              WHERE b.trip_id = t.id AND ${PAID})::float8 AS revenue
       FROM trips t JOIN routes r ON r.id = t.route_id JOIN buses bus ON bus.id = t.bus_id
      WHERE ${COUNTED_TRIPS} AND t.departure_at >= ${FROM_TS} AND t.departure_at < ${TO_TS} AND ${ROUTE}
      ORDER BY t.departure_at DESC LIMIT $4 OFFSET $5`,
    [from, to, routeId, limit, offset]);
  return rows;
}

module.exports = { ticketCounts, bookingStatusCounts, bookingsSeries, tripPerformance };
