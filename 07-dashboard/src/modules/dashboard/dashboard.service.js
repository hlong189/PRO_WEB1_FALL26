/* Chức năng 7 - Dashboard: GOM số liệu từ 3 báo cáo (doanh thu, vé, lấp đầy) thành trang tổng quan */
const { fillRate, range } = require('../reports-common');
const revenueReport = require('../revenue-report');
const ticketStats = require('../ticket-stats');
const occupancy = require('../occupancy');

async function overview(q) {
  const [rev, tk, seats, statuses] = await Promise.all([
    revenueReport.getTotals(q), ticketStats.getTicketCounts(q),
    occupancy.getSeatTotals(q), ticketStats.getBookingStatusCounts(q),
  ]);
  const byStatus = { pending: 0, confirmed: 0, cancelled: 0, expired: 0 };
  statuses.forEach((s) => { byStatus[s.status] = s.bookings; });
  return {
    range: range(q),
    revenue: { gross: rev.gross, refunded: rev.refunded, net: rev.net, payments: rev.payments },
    tickets: { sold: tk.sold, checked_in: tk.checked_in, cancelled: tk.cancelled,
               available_for_sale: seats.available_for_sale },
    occupancy: { booked_seats: seats.booked, sellable_seats: seats.sellable,
                 held_seats: seats.held, blocked_seats: seats.blocked,
                 fill_rate_percent: fillRate(seats.booked, seats.sellable) },
    bookings: { ...byStatus, total: Object.values(byStatus).reduce((s, n) => s + n, 0) },
  };
}

module.exports = { overview };
