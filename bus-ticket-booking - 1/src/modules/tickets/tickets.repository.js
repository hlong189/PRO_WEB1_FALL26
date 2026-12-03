
// src/modules/tickets/tickets.repository.js

const pool = require('../../config/database');

async function getTicketsByUser(userId) {
    const result = await pool.query(
        `SELECT
            t.id,
            t.ticket_code,
            t.status,
            t.issued_at,
            bi.passenger_name,
            bi.passenger_phone,
            b.booking_code,
            tr.departure_at,
            tr.arrival_at,
            r.name AS route_name,
            s.seat_number
        FROM tickets t
        JOIN booking_items bi ON bi.id = t.booking_item_id
        JOIN bookings b ON b.id = bi.booking_id
        JOIN trips tr ON tr.id = b.trip_id
        JOIN routes r ON r.id = tr.route_id
        JOIN trip_seats ts ON ts.id = bi.trip_seat_id
        JOIN seats s ON s.id = ts.seat_id
        WHERE b.user_id = $1
        ORDER BY t.issued_at DESC`,
        [userId]
    );

    return result.rows;
}

async function getTicketDetail(ticketId, userId) {
    const result = await pool.query(
        `SELECT
            t.id,
            t.ticket_code,
            t.status,
            t.issued_at,
            bi.passenger_name,
            bi.passenger_phone,
            bi.price,
            b.booking_code,
            b.contact_name,
            b.contact_email,
            tr.departure_at,
            tr.arrival_at,
            r.name AS route_name,
            s.seat_number,
            pickup_stop.name AS pickup_name,
            dropoff_stop.name AS dropoff_name,
            p.paid_at
        FROM tickets t
        JOIN booking_items bi ON bi.id = t.booking_item_id
        JOIN bookings b ON b.id = bi.booking_id
        JOIN trips tr ON tr.id = b.trip_id
        JOIN routes r ON r.id = tr.route_id
        JOIN trip_seats ts ON ts.id = bi.trip_seat_id
        JOIN seats s ON s.id = ts.seat_id
        JOIN trip_stops pickup ON pickup.id = b.pickup_trip_stop_id
        JOIN stops pickup_stop ON pickup_stop.id = pickup.stop_id
        JOIN trip_stops dropoff ON dropoff.id = b.dropoff_trip_stop_id
        JOIN stops dropoff_stop ON dropoff_stop.id = dropoff.stop_id
        LEFT JOIN payments p
            ON p.booking_id = b.id AND p.status = 'success'
        WHERE t.id = $1
          AND (b.user_id = $2 OR b.user_id IS NULL)
        LIMIT 1`,
        [ticketId, userId]
    );

    return result.rows[0];
}

module.exports = {
    getTicketsByUser,
    getTicketDetail
};
