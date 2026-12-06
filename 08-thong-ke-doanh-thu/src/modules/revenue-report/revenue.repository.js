/* Chức năng 8 - Thống kê doanh thu (CHỈ ĐỌC; được JOIN nhiều bảng - DESIGN 3.2) */
const { TZ } = require('../../utils/datetime');
const { FROM_TS, TO_TS, ROUTE, COUNTED_TRIPS, PAID } = require('../reports-common/reports.sql');

/** Doanh thu thực = amount - refunded_amount của payment success/refunded, theo paid_at */
async function revenueTotals(db, { from, to, routeId }) {
  const { rows } = await db.query(
    `SELECT COALESCE(SUM(p.amount),0)::float8 AS gross,
            COALESCE(SUM(p.refunded_amount),0)::float8 AS refunded,
            COALESCE(SUM(p.amount - p.refunded_amount),0)::float8 AS net,
            COUNT(*)::int AS payments
       FROM payments p
       JOIN bookings b ON b.id = p.booking_id
       JOIN trips t ON t.id = b.trip_id
      WHERE ${PAID} AND p.paid_at >= ${FROM_TS} AND p.paid_at < ${TO_TS} AND ${ROUTE}`,
    [from, to, routeId]);
  return rows[0];
}

/** Chuỗi thời gian có điền 0 cho kỳ không có giao dịch (để vẽ biểu đồ liền mạch) */
async function revenueSeries(db, { from, to, routeId, groupBy }) {
  const { rows } = await db.query(
    `WITH periods AS (
       SELECT generate_series(date_trunc($4::text, ($1::date)::timestamp),
                              date_trunc($4::text, ($2::date)::timestamp),
                              ('1 ' || $4::text)::interval) AS ps),
     agg AS (
       SELECT date_trunc($4::text, p.paid_at AT TIME ZONE '${TZ}') AS ps,
              SUM(p.amount)::float8 AS gross,
              SUM(p.refunded_amount)::float8 AS refunded,
              SUM(p.amount - p.refunded_amount)::float8 AS net,
              COUNT(*)::int AS payments
         FROM payments p JOIN bookings b ON b.id = p.booking_id JOIN trips t ON t.id = b.trip_id
        WHERE ${PAID} AND p.paid_at >= ${FROM_TS} AND p.paid_at < ${TO_TS} AND ${ROUTE}
        GROUP BY 1)
     SELECT periods.ps::date::text AS period_start,
            COALESCE(agg.gross,0)::float8 AS gross, COALESCE(agg.refunded,0)::float8 AS refunded,
            COALESCE(agg.net,0)::float8 AS net, COALESCE(agg.payments,0)::int AS payments
       FROM periods LEFT JOIN agg ON agg.ps = periods.ps
      ORDER BY periods.ps`,
    [from, to, routeId, groupBy]);
  return rows;
}

async function revenueByRoute(db, { from, to, routeId }) {
  const { rows } = await db.query(
    `SELECT r.id AS route_id, r.name AS route_name,
            SUM(p.amount - p.refunded_amount)::float8 AS net,
            SUM(p.refunded_amount)::float8 AS refunded, COUNT(*)::int AS payments
       FROM payments p JOIN bookings b ON b.id = p.booking_id
       JOIN trips t ON t.id = b.trip_id JOIN routes r ON r.id = t.route_id
      WHERE ${PAID} AND p.paid_at >= ${FROM_TS} AND p.paid_at < ${TO_TS} AND ${ROUTE}
      GROUP BY r.id, r.name ORDER BY net DESC`, [from, to, routeId]);
  return rows;
}

module.exports = { revenueTotals, revenueSeries, revenueByRoute };
