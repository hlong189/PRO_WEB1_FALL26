const findCheckInById = async (db, id) => {
  const { rows } = await db.query(
    `SELECT ci.id, ci.checked_in_at, tk.ticket_code, bi.passenger_name, s.seat_number,
            b.trip_id, u.full_name AS staff_name
       FROM check_ins ci
       JOIN tickets tk ON tk.id = ci.ticket_id
       JOIN booking_items bi ON bi.id = tk.booking_item_id
       JOIN bookings b ON b.id = bi.booking_id
       JOIN trip_seats tseat ON tseat.id = bi.trip_seat_id
       JOIN seats s ON s.id = tseat.seat_id
       JOIN users u ON u.id = ci.staff_id
      WHERE ci.id = $1`, [id]);
  return rows[0] || null;
};

/** Bước nguyên tử chống check-in 2 lần: chỉ UPDATE được khi vé còn `valid` (DATABASE 7.7) */
const markTicketCheckedIn = async (client, ticketId) => {
  const { rows } = await client.query(
    `UPDATE tickets SET status = 'checked_in' WHERE id = $1 AND status = 'valid' RETURNING id`, [ticketId]);
  return rows.length === 1;
};

const insertCheckIn = async (client, ticketId, staffId) => {
  const { rows } = await client.query(
    `INSERT INTO check_ins (ticket_id, staff_id) VALUES ($1, $2) RETURNING id, checked_in_at`,
    [ticketId, staffId]);
  return rows[0];
};

const getTicketStatus = async (db, ticketId) => {
  const { rows } = await db.query(`SELECT status FROM tickets WHERE id = $1`, [ticketId]);
  return rows[0] ? rows[0].status : null;
};

module.exports = { findCheckInById, markTicketCheckedIn, insertCheckIn, getTicketStatus };
