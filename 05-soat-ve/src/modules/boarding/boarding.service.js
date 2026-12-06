const { query } = require('../../config/db');
const { E } = require('../../utils/errors');
const { toVNIso } = require('../../utils/datetime');
const tickets = require('../tickets');
const trips = require('../trips');
const repo = require('./boarding.repository');

/** Staff* (API 3.3): admin, hoặc staff được phân công chuyến đó. */
async function assertTripAccess(user, tripId) {
  const trip = await trips.getTripBasic(tripId);
  if (!trip) throw E.notFound('Không tìm thấy chuyến');
  if (user.role === 'admin') return trip;
  if (user.role === 'staff' && await trips.isStaffAssigned(tripId, user.id)) return trip;
  throw E.forbidden('Bạn không được phân công cho chuyến này');
}

function toPassengerDto(t) {
  return {
    ticket_code: t.ticket_code,
    passenger_name: t.passenger_name,
    seat_number: t.seat_number,
    pickup: t.pickup_name,
    dropoff: t.dropoff_name,
    ticket_status: t.status,
    checked_in_at: toVNIso(t.checked_in_at),
  };
}

async function listPassengers(tripId) {
  const rows = await tickets.listTicketsOfTrip(tripId);
  const items = rows.map(toPassengerDto);
  const checked = items.filter((i) => i.ticket_status === 'checked_in').length;
  return { items, summary: { total: items.length, checked_in: checked, remaining: items.length - checked } };
}

async function listCheckIns(tripId) {
  const rows = await repo.listCheckInsByTrip({ query }, tripId);
  return {
    items: rows.map((r) => ({
      id: r.id, ticket_code: r.ticket_code, passenger_name: r.passenger_name,
      seat_number: r.seat_number, staff_name: r.staff_name, checked_in_at: toVNIso(r.checked_in_at),
    })),
  };
}

module.exports = { assertTripAccess, listPassengers, listCheckIns };
