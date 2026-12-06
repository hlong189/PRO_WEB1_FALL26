/* Đơn mẫu đủ các trạng thái + vé + một vé đã check-in. */
module.exports = async (c, ctx) => {
  const U = ctx.users;
  async function make({ code, userId = null, trip, seats, status, name, email, phone, paidDaysAgo = 0,
    cancelled = false, refundPercent = 0, checkedIn = [] }) {
    const tripId = ctx.trips[trip];
    const { rows: [tr] } = await c.query(`SELECT base_price FROM trips WHERE id=$1`, [tripId]);
    const { rows: [pk] } = await c.query(`SELECT id FROM trip_stops WHERE trip_id=$1 AND stop_type='pickup' AND stop_order=1`, [tripId]);
    const { rows: [dr] } = await c.query(`SELECT id FROM trip_stops WHERE trip_id=$1 AND stop_type='dropoff' AND stop_order=1`, [tripId]);
    const total = tr.base_price * seats.length;
    const refund = cancelled ? Math.floor((total * refundPercent) / 100) : 0;
    const dbStatus = cancelled ? 'cancelled' : status;
    const createdAgo = `now() - make_interval(days => ${paidDaysAgo}) - interval '5 minutes'`;
    const { rows: [b] } = await c.query(
      `INSERT INTO bookings (booking_code,user_id,trip_id,contact_name,contact_email,contact_phone,pickup_trip_stop_id,dropoff_trip_stop_id,
         total_amount,status,expires_at,cancelled_at,cancel_reason,refund_amount,created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::varchar,
         CASE WHEN $10::varchar='pending' THEN now() + interval '10 minutes' END,
         CASE WHEN $10::varchar='cancelled' THEN now() END, CASE WHEN $10::varchar='cancelled' THEN 'Khách yêu cầu hủy' END, $11, ${createdAgo}) RETURNING id`,
      [code, userId, tripId, name, email, phone, pk.id, dr.id, total, dbStatus, refund]);

    const { rows: ts } = await c.query(
      `SELECT ts.id, s.seat_number FROM trip_seats ts JOIN seats s ON s.id=ts.seat_id
        WHERE ts.trip_id=$1 AND s.seat_number = ANY($2) ORDER BY s.seat_number`, [tripId, seats]);
    const isPaid = status === 'confirmed' || cancelled;
    let n = 0;
    for (const seat of ts) {
      n += 1;
      const { rows: [bi] } = await c.query(
        `INSERT INTO booking_items (booking_id,trip_seat_id,passenger_name,passenger_phone,price) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
        [b.id, seat.id, `${name} (${seat.seat_number})`, phone, tr.base_price]);
      if (status === 'confirmed' && !cancelled) {
        await c.query(`UPDATE trip_seats SET status='booked', booking_id=$2 WHERE id=$1`, [seat.id, b.id]);
      } else if (status === 'pending') {
        await c.query(`UPDATE trip_seats SET status='held', hold_token=gen_random_uuid(), held_until=now() + interval '10 minutes', booking_id=$2 WHERE id=$1`, [seat.id, b.id]);
      }
      if (isPaid) {
        const checked = checkedIn.includes(seat.seat_number);
        const { rows: [tk] } = await c.query(
          `INSERT INTO tickets (ticket_code,booking_item_id,status,issued_at,cancelled_at)
           VALUES ($1,$2,$3::varchar, now() - make_interval(days => ${paidDaysAgo}), CASE WHEN $3::varchar='cancelled' THEN now() END) RETURNING id`,
          [`${code}-${String(n).padStart(2, '0')}`, bi.id, cancelled ? 'cancelled' : checked ? 'checked_in' : 'valid']);
        if (checked && !cancelled) await c.query(`INSERT INTO check_ins (ticket_id,staff_id) VALUES ($1,$2)`, [tk.id, U.staff1]);
      }
    }
    if (isPaid) {
      const pstatus = cancelled && refund > 0 ? 'refunded' : 'success';
      await c.query(
        `INSERT INTO payments (booking_id,transaction_code,payment_method,amount,status,paid_at,refunded_amount,refunded_at)
         VALUES ($1,$2,'e_wallet',$3,$4::varchar, now() - make_interval(days => ${paidDaysAgo}), $5, CASE WHEN $5::int > 0 THEN now() END)`,
        [b.id, `TX-${code}`, total, pstatus, refund]);
    } else if (status === 'pending') {
      await c.query(`INSERT INTO payments (booking_id,transaction_code,payment_method,amount,status) VALUES ($1,$2,'e_wallet',$3,'pending')`,
        [b.id, `TX-${code}`, total]);
    }
  }

  // Chuyến sắp chạy ("soon") - dùng để thử check-in
  await make({ code: 'K7M2QX9P', userId: U.customer1, trip: 'soon', seats: ['A01', 'A02'], status: 'confirmed', name: 'Nguyen Van A', email: 'customer1@bus.test', phone: '0911111111' });
  await make({ code: 'HX4T8NWB', trip: 'soon', seats: ['A03'], status: 'confirmed', name: 'Khach Vang Lai', email: 'guest@example.com', phone: '0988888888' });
  await make({ code: 'PQ3RV6ZD', userId: U.customer2, trip: 'soon', seats: ['A04'], status: 'pending', name: 'Tran Thi B', email: 'customer2@bus.test', phone: '0922222222' });
  await make({ code: 'ZC9JL5FA', userId: U.customer3, trip: 'soon', seats: ['A05'], status: 'confirmed', cancelled: true, refundPercent: 100, paidDaysAgo: 1, name: 'Le Van C', email: 'customer3@bus.test', phone: '0933333333' });
  await make({ code: 'MB2YE7GS', trip: 'soon', seats: ['A06'], status: 'expired', name: 'Het Han', email: 'expired@example.com', phone: '0977777777' });
  // Chuyến sắp tới khác
  await make({ code: 'TD8WK4HN', userId: U.customer1, trip: 'r1d1', seats: ['A01', 'A02', 'A03'], status: 'confirmed', paidDaysAgo: 1, name: 'Nguyen Van A', email: 'customer1@bus.test', phone: '0911111111' });
  await make({ code: 'RN6XC3QA', trip: 'r3d1', seats: ['A01'], status: 'confirmed', paidDaysAgo: 2, name: 'Pham Thi D', email: 'd@example.com', phone: '0966666666' });
  await make({ code: 'CJ9TQ5XL', trip: 'r2d1', seats: ['A01', 'A02'], status: 'confirmed', cancelled: true, refundPercent: 50, paidDaysAgo: 4, name: 'Hoan Mot Nua', email: 'half@example.com', phone: '0955555555' });
  // Chuyến đã hoàn thành (có vé check-in, doanh thu quá khứ)
  await make({ code: 'VS5PH9JE', userId: U.customer2, trip: 'done1', seats: ['A01', 'A02', 'A03'], status: 'confirmed', paidDaysAgo: 6, checkedIn: ['A01', 'A02', 'A03'], name: 'Khach Hai', email: 'customer2@bus.test', phone: '0922222222' });
  await make({ code: 'GL7DB2KT', trip: 'done1', seats: ['A04', 'A05'], status: 'confirmed', paidDaysAgo: 5, checkedIn: ['A04'], name: 'Khach E', email: 'e@example.com', phone: '0944444444' });
  await make({ code: 'WE4MZ8UC', trip: 'done2', seats: ['A01', 'A02', 'A03', 'A04'], status: 'confirmed', paidDaysAgo: 4, checkedIn: ['A01', 'A02', 'A03', 'A04'], name: 'Khach F', email: 'f@example.com', phone: '0933000000' });
  await make({ code: 'AY3FN6RB', userId: U.customer1, trip: 'done2', seats: ['A05'], status: 'confirmed', paidDaysAgo: 3, name: 'Nguyen Van A', email: 'customer1@bus.test', phone: '0911111111' });
};
