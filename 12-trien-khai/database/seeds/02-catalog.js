module.exports = async (c, ctx) => {
  const stationsData = [
    ['Bến xe Miền Đông', '292 Đinh Bộ Lĩnh, Bình Thạnh', 'Hồ Chí Minh'],
    ['Bến xe Liên tỉnh Đà Lạt', '1 Tô Hiến Thành, Đà Lạt', 'Đà Lạt'],
    ['Bến xe phía Nam Nha Trang', 'Km4 Đường 23/10, Nha Trang', 'Nha Trang'],
    ['Bến xe Cần Thơ', '91B Nguyễn Văn Linh, Cần Thơ', 'Cần Thơ'],
    ['Bến xe Vũng Tàu', '192 Nam Kỳ Khởi Nghĩa, Vũng Tàu', 'Vũng Tàu'],
  ];
  const st = [];
  for (const [name, address, province] of stationsData) {
    const { rows } = await c.query(`INSERT INTO stations (name,address,province) VALUES ($1,$2,$3) RETURNING id`, [name, address, province]);
    st.push(rows[0].id);
    for (const n of [1, 2]) {
      await c.query(`INSERT INTO stops (station_id,name,address,stop_type) VALUES ($1,$2,$3,'both')`,
        [rows[0].id, `${name} – Điểm ${n}`, address]);
    }
  }
  ctx.stations = st;
  const routesData = [  // [origin idx, dest idx, phút, km]
    [0, 1, 360, 300], [1, 0, 360, 300], [0, 2, 540, 430], [0, 3, 210, 170], [0, 4, 120, 100],
  ];
  ctx.routes = [];
  for (const [o, d, mins, km] of routesData) {
    const { rows } = await c.query(
      `INSERT INTO routes (name, origin_station_id, destination_station_id, estimated_duration_minutes, distance_km)
       VALUES ($1,$2,$3,$4,$5) RETURNING id`,
      [`${stationsData[o][2]} – ${stationsData[d][2]}`, st[o], st[d], mins, km]);
    ctx.routes.push({ id: rows[0].id, mins });
    await c.query(`INSERT INTO route_stops (route_id,station_id,stop_order,offset_minutes) VALUES ($1,$2,1,0),($1,$3,2,$4)`,
      [rows[0].id, st[o], st[d], mins]);
  }
  ctx.buses = [];
  const types = ['sleeper', 'sleeper', 'limousine', 'seat', 'seat', 'limousine'];
  for (let i = 0; i < 6; i++) {
    const { rows } = await c.query(
      `INSERT INTO buses (license_plate, bus_name, bus_type, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [`51B-${10000 + i * 111}`, `Xe số ${i + 1}`, types[i]]);
    ctx.buses.push(rows[0].id);
    for (let n = 1; n <= 12; n++) {      // 12 ghế: 6 hàng x 2 cột
      await c.query(`INSERT INTO seats (bus_id,seat_number,seat_type,floor,row_no,col_no) VALUES ($1,$2,'standard',1,$3,$4)`,
        [rows[0].id, `A${String(n).padStart(2, '0')}`, Math.ceil(n / 2), ((n - 1) % 2) + 1]);
    }
  }
  await c.query(`INSERT INTO cancellation_rules (min_hours_before_departure, refund_percent) VALUES (24,100),(6,50),(0,0)`);
};
