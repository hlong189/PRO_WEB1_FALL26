const { TZ } = require('../../utils/datetime');

const SORT = { created_at: 'b.created_at', total_amount: 'b.total_amount', departure_at: 't.departure_at' };

async function list(db, f) {
  const dir = f.sort_order === 'asc' ? 'ASC' : 'DESC';
  const like = f.q ? `%${f.q.replace(/[\\%_]/g, '\\$&')}%` : null;
  const { rows } = await db.query(
    `SELECT b.booking_code, b.status, b.total_amount, b.contact_name, b.contact_email, b.contact_phone,
            b.created_at, b.trip_id, r.name AS route_name, t.departure_at,
            (SELECT COUNT(*) FROM booking_items bi WHERE bi.booking_id = b.id)::int AS seat_count,
            COUNT(*) OVER()::int AS total_rows
       FROM bookings b JOIN trips t ON t.id = b.trip_id JOIN routes r ON r.id = t.route_id
      WHERE ($1::text IS NULL OR b.status = $1)
        AND ($2::int IS NULL OR b.trip_id = $2)
        AND ($3::text IS NULL OR b.booking_code ILIKE $3 OR b.contact_email ILIKE $3 OR b.contact_phone ILIKE $3)
        AND ($4::date IS NULL OR b.created_at >= ($4::date)::timestamp AT TIME ZONE '${TZ}')
        AND ($5::date IS NULL OR b.created_at <  (($5::date) + 1)::timestamp AT TIME ZONE '${TZ}')
      ORDER BY ${SORT[f.sort_by]} ${dir}, b.id DESC
      LIMIT $6 OFFSET $7`,
    [f.status || null, f.trip_id || null, like, f.date_from || null, f.date_to || null, f.limit, (f.page - 1) * f.limit]);
  return rows;
}

async function findDetail(db, code) {
  const { rows } = await db.query(
    `SELECT b.id, b.booking_code, b.status, b.total_amount, b.refund_amount, b.cancel_reason, b.cancelled_at,
            b.created_at, b.expires_at, b.contact_name, b.contact_email, b.contact_phone, b.user_id,
            t.id AS trip_id, t.departure_at, t.arrival_at, t.status AS trip_status, r.name AS route_name,
            pst.name AS pickup_name, dst.name AS dropoff_name
       FROM bookings b JOIN trips t ON t.id = b.trip_id JOIN routes r ON r.id = t.route_id
       JOIN trip_stops tps ON tps.id = b.pickup_trip_stop_id JOIN stops pst ON pst.id = tps.stop_id
       JOIN trip_stops tds ON tds.id = b.dropoff_trip_stop_id JOIN stops dst ON dst.id = tds.stop_id
      WHERE b.booking_code = $1`, [code]);
  return rows[0] || null;
}

async function findItems(db, bookingId) {
  const { rows } = await db.query(
    `SELECT bi.passenger_name, bi.passenger_phone, bi.price, s.seat_number,
            tk.ticket_code, tk.status AS ticket_status, ci.checked_in_at
       FROM booking_items bi
       JOIN trip_seats ts ON ts.id = bi.trip_seat_id JOIN seats s ON s.id = ts.seat_id
       LEFT JOIN tickets tk ON tk.booking_item_id = bi.id
       LEFT JOIN check_ins ci ON ci.ticket_id = tk.id
      WHERE bi.booking_id = $1 ORDER BY s.seat_number`, [bookingId]);
  return rows;
}

async function findPayments(db, bookingId) {
  const { rows } = await db.query(
    `SELECT transaction_code, payment_method, amount, status, paid_at, refunded_amount, refunded_at, failure_reason
       FROM payments WHERE booking_id = $1 ORDER BY id`, [bookingId]);
  return rows;
}

module.exports = { list, findDetail, findItems, findPayments };
