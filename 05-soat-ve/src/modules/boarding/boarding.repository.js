/* Soát vé: danh sách lượt check-in của một chuyến */
const listCheckInsByTrip = async (db, tripId) => {
  const { rows } = await db.query(
    `SELECT ci.id, ci.checked_in_at, tk.ticket_code, bi.passenger_name, s.seat_number,
            u.full_name AS staff_name
       FROM check_ins ci
       JOIN tickets tk ON tk.id = ci.ticket_id
       JOIN booking_items bi ON bi.id = tk.booking_item_id
       JOIN bookings b ON b.id = bi.booking_id
       JOIN trip_seats tseat ON tseat.id = bi.trip_seat_id
       JOIN seats s ON s.id = tseat.seat_id
       JOIN users u ON u.id = ci.staff_id
      WHERE b.trip_id = $1
      ORDER BY ci.checked_in_at DESC`, [tripId]);
  return rows;
};

module.exports = { listCheckInsByTrip };
