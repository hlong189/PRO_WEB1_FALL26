const { toVNIso } = require('../../utils/datetime');
const { db, fillRate, label, args, range } = require('../reports-common');
const repo = require('./ticket-stats.repository');

/** Số vé đã bán / đã check-in / đã hủy (dashboard dùng lại) */
const getTicketCounts = (q) => repo.ticketCounts(db, args(q));
/** Số đơn theo trạng thái (dashboard dùng lại) */
const getBookingStatusCounts = (q) => repo.bookingStatusCounts(db, args(q));

async function bookings(q) {
  const a = args(q);
  const [statuses, series] = await Promise.all([repo.bookingStatusCounts(db, a), repo.bookingsSeries(db, a)]);
  return {
    range: range(q), group_by: q.group_by,
    by_status: statuses,
    series: series.map((r) => ({ period: label(r.period_start, q.group_by), ...r })),
  };
}

async function trips(q) {
  const offset = (q.page - 1) * q.limit;
  const rows = await repo.tripPerformance(db, { ...args(q), limit: q.limit, offset });
  const total = rows[0] ? rows[0].total_rows : 0;
  return {
    items: rows.map((r) => ({
      trip_id: r.trip_id, route_name: r.route_name, departure_at: toVNIso(r.departure_at),
      status: r.status, license_plate: r.license_plate,
      sellable_seats: r.sellable, booked_seats: r.booked, available_seats: r.available_seats,
      tickets_sold: r.tickets_sold, checked_in: r.checked_in, revenue: r.revenue,
      fill_rate_percent: fillRate(r.booked, r.sellable),
    })),
    pagination: { page: q.page, limit: q.limit, total, total_pages: Math.ceil(total / q.limit) },
  };
}

module.exports = { getTicketCounts, getBookingStatusCounts, bookings, trips };
