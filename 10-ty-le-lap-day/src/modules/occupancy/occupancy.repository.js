/* Chức năng 10 - Tỷ lệ lấp đầy: ghế booked / ghế bán được, KHÔNG tính ghế đang giữ hay bị khóa (CHỈ ĐỌC) */
const { TZ } = require('../../utils/datetime');
const { FROM_TS, TO_TS, ROUTE, COUNTED_TRIPS, PAID } = require('../reports-common/reports.sql');

/**
 * Ghế của các chuyến KHỞI HÀNH trong khoảng.
 * - sellable (mẫu số): ghế không bị admin khóa => KHÔNG tính `unavailable`
 * - booked (tử số): chỉ ghế đã bán thành công => KHÔNG tính ghế đang `held`
 * - available_for_sale: ghế còn trống của chuyến đang mở bán (held hết hạn = trống)
 */
async function seatTotals(db, { from, to, routeId }) {
  const { rows } = await db.query(
    `SELECT COUNT(*) FILTER (WHERE ts.status <> 'unavailable')::int AS sellable,
            COUNT(*) FILTER (WHERE ts.status = 'booked')::int AS booked,
            COUNT(*) FILTER (WHERE ts.status = 'held' AND ts.held_until >= now())::int AS held,
            COUNT(*) FILTER (WHERE ts.status = 'unavailable')::int AS blocked,
            COUNT(*) FILTER (WHERE t.status = 'active' AND (ts.status = 'available'
              OR (ts.status = 'held' AND ts.held_until < now())))::int AS available_for_sale
       FROM trip_seats ts JOIN trips t ON t.id = ts.trip_id
      WHERE ${COUNTED_TRIPS} AND t.departure_at >= ${FROM_TS} AND t.departure_at < ${TO_TS} AND ${ROUTE}`,
    [from, to, routeId]);
  return rows[0];
}

async function seatsByRoute(db, { from, to, routeId }) {
  const { rows } = await db.query(
    `SELECT r.id AS route_id, r.name AS route_name, COUNT(DISTINCT t.id)::int AS trips,
            COUNT(*) FILTER (WHERE ts.status <> 'unavailable')::int AS sellable,
            COUNT(*) FILTER (WHERE ts.status = 'booked')::int AS booked
       FROM trip_seats ts JOIN trips t ON t.id = ts.trip_id JOIN routes r ON r.id = t.route_id
      WHERE ${COUNTED_TRIPS} AND t.departure_at >= ${FROM_TS} AND t.departure_at < ${TO_TS} AND ${ROUTE}
      GROUP BY r.id, r.name ORDER BY r.name`, [from, to, routeId]);
  return rows;
}

async function seatsSeries(db, { from, to, routeId, groupBy }) {
  const { rows } = await db.query(
    `WITH periods AS (
       SELECT generate_series(date_trunc($4::text, ($1::date)::timestamp),
                              date_trunc($4::text, ($2::date)::timestamp),
                              ('1 ' || $4::text)::interval) AS ps),
     agg AS (
       SELECT date_trunc($4::text, t.departure_at AT TIME ZONE '${TZ}') AS ps,
              COUNT(*) FILTER (WHERE ts.status <> 'unavailable')::int AS sellable,
              COUNT(*) FILTER (WHERE ts.status = 'booked')::int AS booked
         FROM trip_seats ts JOIN trips t ON t.id = ts.trip_id
        WHERE ${COUNTED_TRIPS} AND t.departure_at >= ${FROM_TS} AND t.departure_at < ${TO_TS} AND ${ROUTE}
        GROUP BY 1)
     SELECT periods.ps::date::text AS period_start,
            COALESCE(agg.sellable,0)::int AS sellable, COALESCE(agg.booked,0)::int AS booked
       FROM periods LEFT JOIN agg ON agg.ps = periods.ps ORDER BY periods.ps`,
    [from, to, routeId, groupBy]);
  return rows;
}

module.exports = { seatTotals, seatsByRoute, seatsSeries };
