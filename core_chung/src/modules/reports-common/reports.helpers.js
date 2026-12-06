const { query } = require('../../config/db');

const db = { query };
const fillRate = (booked, sellable) => (sellable > 0 ? Math.round((booked / sellable) * 1000) / 10 : 0);

/** Nhãn kỳ: day/week = YYYY-MM-DD (đầu kỳ), month = YYYY-MM, year = YYYY */
function label(periodStart, groupBy) {
  if (groupBy === 'month') return periodStart.slice(0, 7);
  if (groupBy === 'year') return periodStart.slice(0, 4);
  return periodStart;
}

const args = (q) => ({ from: q.from, to: q.to, routeId: q.route_id || null, groupBy: q.group_by });
const range = (q) => ({ from: q.from, to: q.to, route_id: q.route_id || null });

module.exports = { db, fillRate, label, args, range };
