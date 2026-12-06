const { db, fillRate, label, args, range } = require('../reports-common');
const repo = require('./occupancy.repository');

/** Tổng ghế (dashboard dùng lại) */
const getSeatTotals = (q) => repo.seatTotals(db, args(q));

async function seats(q) {
  const a = args(q);
  const [totals, byRoute, series] = await Promise.all([
    repo.seatTotals(db, a), repo.seatsByRoute(db, a), repo.seatsSeries(db, a)]);
  return {
    range: range(q), group_by: q.group_by,
    totals: { sellable_seats: totals.sellable, booked_seats: totals.booked, held_seats: totals.held,
              blocked_seats: totals.blocked, available_for_sale: totals.available_for_sale,
              fill_rate_percent: fillRate(totals.booked, totals.sellable) },
    by_route: byRoute.map((r) => ({ ...r, fill_rate_percent: fillRate(r.booked, r.sellable) })),
    series: series.map((r) => ({ period: label(r.period_start, q.group_by), ...r,
      fill_rate_percent: fillRate(r.booked, r.sellable) })),
  };
}

module.exports = { getSeatTotals, seats };
