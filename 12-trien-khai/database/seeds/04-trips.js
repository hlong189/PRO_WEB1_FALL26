/* Mọi giờ chuyến tính theo now() (DATABASE 10.2) để demo luôn có chuyến sắp chạy. */
const VN_MIDNIGHT = `(date_trunc('day', now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh')`;

module.exports = async (c, ctx) => {
  ctx.trips = {};
  const addTrip = async (key, routeIdx, busIdx, depSql, depArgs, status, price) => {
    const route = ctx.routes[routeIdx];
    const { rows } = await c.query(
      `INSERT INTO trips (route_id,bus_id,departure_at,arrival_at,base_price,status)
       VALUES ($1,$2, ${depSql}, (${depSql}) + make_interval(mins => $${depArgs.length + 3}), $${depArgs.length + 4}, $${depArgs.length + 5})
       RETURNING id`,
      [route.id, ctx.buses[busIdx], ...depArgs, route.mins, price, status]);
    const id = rows[0].id;
    ctx.trips[key] = id;
    const o = ctx.stations[[0, 1, 0, 0, 0][routeIdx]]; const d = ctx.stations[[1, 0, 2, 3, 4][routeIdx]];
    const stop = async (stationId, n) => (await c.query(`SELECT id FROM stops WHERE station_id=$1 ORDER BY id OFFSET $2 LIMIT 1`, [stationId, n])).rows[0].id;
    await c.query(`INSERT INTO trip_stops (trip_id,stop_id,stop_type,stop_order) VALUES ($1,$2,'pickup',1),($1,$3,'pickup',2),($1,$4,'dropoff',1)`,
      [id, await stop(o, 0), await stop(o, 1), await stop(d, 0)]);
    if (status !== 'draft') {
      await c.query(`INSERT INTO trip_seats (trip_id, seat_id) SELECT $1, id FROM seats WHERE bus_id = $2 AND is_active`, [id, ctx.buses[busIdx]]);
    }
    return id;
  };
  const dayAt = (d) => [`${VN_MIDNIGHT} + make_interval(days => $3, hours => 7, mins => 30)`, [d]];
  const prices = [250000, 250000, 320000, 150000, 120000];

  // 5 tuyến x ngày +1..+3, 07:30 giờ VN (mỗi tuyến một xe riêng -> không trùng giờ)
  // Tham số: $1 route_id, $2 bus_id, $3.. = depArgs
  for (let r = 0; r < 5; r++) {
    for (const d of [1, 2, 3]) {
      const [sql, args] = dayAt(d);
      await addTrip(`r${r + 1}d${d}`, r, r, sql, args, 'active', prices[r]);
    }
  }
  const [farSql, farArgs] = dayAt(10);
  await addTrip('far', 0, 0, farSql, farArgs, 'active', 250000);
  // Chuyến sắp chạy trong ~90 phút: đang trong khung check-in 2 giờ
  await addTrip('soon', 0, 5, `now() + make_interval(mins => $3)`, [90], 'active', 250000);
  // Chuyến đã chạy xong (để có doanh thu/vé đã check-in trong báo cáo)
  await addTrip('done1', 0, 5, `now() - make_interval(days => $3)`, [3], 'completed', 250000);
  await addTrip('done2', 2, 5, `now() - make_interval(days => $3)`, [2], 'completed', 320000);
  // Chuyến nháp (chưa có trip_seats)
  const [d8s, d8a] = dayAt(8);
  await addTrip('draft1', 4, 4, d8s, d8a, 'draft', 120000);
  await addTrip('draft2', 3, 3, d8s, d8a, 'draft', 150000);

  // Phân công nhân viên: staff1 -> tuyến 1 (+ chuyến sắp chạy), staff2 -> tuyến 2
  const t = ctx.trips;
  for (const k of ['r1d1', 'r1d2', 'r1d3', 'far', 'soon', 'done1']) await c.query(`INSERT INTO trip_staff (trip_id,user_id) VALUES ($1,$2)`, [t[k], ctx.users.staff1]);
  for (const k of ['r2d1', 'r2d2', 'r2d3', 'done2']) await c.query(`INSERT INTO trip_staff (trip_id,user_id) VALUES ($1,$2)`, [t[k], ctx.users.staff2]);

  // Admin khóa ghế A12 của chuyến sắp chạy (để kiểm tra tỷ lệ lấp đầy không tính ghế bị khóa)
  await c.query(`UPDATE trip_seats SET status='unavailable' WHERE trip_id=$1 AND seat_id IN (SELECT id FROM seats WHERE seat_number='A12' AND bus_id=$2)`, [t.soon, ctx.buses[5]]);
};
