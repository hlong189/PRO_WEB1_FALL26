const s = require('./ticket-stats.service');
module.exports = { getTicketCounts: s.getTicketCounts, getBookingStatusCounts: s.getBookingStatusCounts, bookings: s.bookings, trips: s.trips };
