const { db, label, args, range } = require('../reports-common');
const repo = require('./revenue.repository');

/** Tổng doanh thu (cho dashboard dùng lại) */
const getTotals = (q) => repo.revenueTotals(db, args(q));

async function revenue(q) {
  const a = args(q);
  const [totals, series, byRoute] = await Promise.all([
    repo.revenueTotals(db, a), repo.revenueSeries(db, a), repo.revenueByRoute(db, a)]);
  return {
    range: range(q), group_by: q.group_by,
    totals: { gross: totals.gross, refunded: totals.refunded, net: totals.net },
    series: series.map((r) => ({ period: label(r.period_start, q.group_by), period_start: r.period_start,
      gross: r.gross, refunded: r.refunded, net: r.net, payments: r.payments })),
    by_route: byRoute,
  };
}

module.exports = { getTotals, revenue };
