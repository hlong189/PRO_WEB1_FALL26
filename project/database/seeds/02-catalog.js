module.exports = async (client) => {
  // 1. Bến xe mẫu
  const stationRes = await client.query(`
    INSERT INTO stations (name, province, address, phone, status) VALUES
      ('Bến xe Miền Đông Mới', 'TP. Hồ Chí Minh', '501 Hoàng Hữu Nam, TP. Thủ Đức, TP.HCM', '19001080', 'active'),
      ('Bến xe Liên tỉnh Đà Lạt', 'Lâm Đồng', '01 Tô Hiến Thành, Phường 3, TP. Đà Lạt', '02633822125', 'active'),
      ('Bến xe Phía Nam Nha Trang', 'Khánh Hòa', 'Đường 23/10, Vĩnh Trung, TP. Nha Trang', '02583812812', 'active')
    RETURNING id, name;
  `);
  const [bxMienDong, bxDaLat, bxNhaTrang] = stationRes.rows;

  // 2. Điểm đón/trả thuộc bến
  const stopRes = await client.query(`
    INSERT INTO stops (station_id, name, province, address, stop_type, status) VALUES
      ($1, 'Cổng chính Bến xe Miền Đông Mới', 'TP. Hồ Chí Minh', '501 Hoàng Hữu Nam, TP. Thủ Đức', 'pickup', 'active'),
      ($1, 'Trạm đón Ngã tư Hàng Xanh', 'TP. Hồ Chí Minh', '486 Điện Biên Phủ, Bình Thạnh', 'pickup', 'active'),
      ($2, 'Cổng Bến xe Liên tỉnh Đà Lạt', 'Lâm Đồng', '01 Tô Hiến Thành, Đà Lạt', 'dropoff', 'active'),
      ($2, 'Văn phòng Trung chuyển Chợ Đà Lạt', 'Lâm Đồng', 'Nguyễn Thị Minh Khai, Phường 1, Đà Lạt', 'dropoff', 'active'),
      ($3, 'Bến xe Phía Nam Nha Trang', 'Khánh Hòa', 'Đường 23/10, Nha Trang', 'dropoff', 'active')
    RETURNING id;
  `, [bxMienDong.id, bxDaLat.id, bxNhaTrang.id]);
  const [s1, s2, s3, s4] = stopRes.rows;

  // 3. Tuyến đường & điểm dừng trên tuyến
  const routeRes = await client.query(`
    INSERT INTO routes (code, origin_station_id, destination_station_id, distance_km, estimated_duration_mins, base_price, status)
    VALUES ('SG-DL-01', $1, $2, 310, 420, 320000, 'active')
    ON CONFLICT (code) DO UPDATE SET base_price = EXCLUDED.base_price
    RETURNING id;
  `, [bxMienDong.id, bxDaLat.id]);
  const routeId = routeRes.rows[0].id;

  await client.query(`
    INSERT INTO route_stops (route_id, stop_id, stop_order, arrival_offset_mins, stop_type, is_customer_selectable) VALUES
      ($1, $2, 1, 0, 'pickup', true),
      ($1, $3, 2, 25, 'pickup', true),
      ($1, $4, 3, 405, 'dropoff', true),
      ($1, $5, 4, 420, 'dropoff', true)
    ON CONFLICT (route_id, stop_order) DO NOTHING;
  `, [routeId, s1.id, s2.id, s3.id, s4.id]);

  // 4. Sơ đồ ghế 34 giường (2 tầng: A01-A17, B01-B17)
  const layoutRes = await client.query(`
    INSERT INTO seat_layouts (name, total_floors, total_rows, total_cols, total_seats, description)
    VALUES ('Giường nằm 34 chỗ (2 Tầng)', 2, 6, 5, 34, 'Xe giường nằm 3 dãy, 2 lối đi, 2 tầng')
    ON CONFLICT (name) DO UPDATE SET total_seats = 34
    RETURNING id;
  `);
  const layoutId = layoutRes.rows[0].id;

  const seatValues = [];
  const placeholders = [];
  let pIdx = 1;
  for (let floor = 1; floor <= 2; floor++) {
    const prefix = floor === 1 ? 'A' : 'B';
    let count = 1;
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 5; c++) {
        if (c === 1 || c === 3) continue; // Lối đi
        if (r === 5 && c === 2) continue; // Hàng cuối bỏ ghế giữa để đủ 17 ghế/tầng (34 ghế)
        const code = `${prefix}${String(count++).padStart(2, '0')}`;
        seatValues.push(layoutId, code, floor, r, c, 'sleeper', 0);
        placeholders.push(`($${pIdx++}, $${pIdx++}, $${pIdx++}, $${pIdx++}, $${pIdx++}, $${pIdx++}, $${pIdx++})`);
      }
    }
  }
  await client.query(
    `INSERT INTO seats (layout_id, seat_code, floor, row_idx, col_idx, seat_type, price_surcharge)
     VALUES ${placeholders.join(', ')}
     ON CONFLICT (layout_id, seat_code) DO NOTHING`,
    seatValues
  );

  // 5. Đội xe mẫu
  await client.query(`
    INSERT INTO buses (license_plate, bus_type, seat_layout_id, brand, status) VALUES
      ('51B-294.12', 'Giường nằm 34 chỗ', $1, 'Thaco Mobihome', 'active'),
      ('51B-889.05', 'Giường nằm 34 chỗ', $1, 'Hyundai Universe', 'active')
    ON CONFLICT (license_plate) DO NOTHING;
  `, [layoutId]);

  // 6. Quy tắc hủy vé theo Mục 7.8
  await client.query(`
    INSERT INTO cancellation_rules (min_hours_before_departure, refund_percent, description) VALUES
      (24, 100, 'Hủy trước giờ khởi hành từ 24 giờ trở lên: hoàn 100% tiền vé'),
      (6, 50, 'Hủy từ 6 đến dưới 24 giờ trước giờ khởi hành: hoàn 50% tiền vé'),
      (0, 0, 'Hủy dưới 6 giờ trước giờ khởi hành: không hỗ trợ hoàn tiền')
    ON CONFLICT (min_hours_before_departure) DO NOTHING;
  `);
};