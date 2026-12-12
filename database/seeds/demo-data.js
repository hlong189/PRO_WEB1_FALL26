'use strict';
/* Dữ liệu demo bổ sung: nhiều tuyến/xe/chuyến trong 10 ngày tới, nội dung, đơn đặt vé mẫu.
   Chạy sau seed cơ bản; idempotent (chạy lại không nhân đôi). */
const db = require('../../src/config/db');

const STATIONS = [
  ['Bến xe Mỹ Đình', 'Hà Nội', '20 Phạm Hùng, Nam Từ Liêm'],
  ['Bến xe Niệm Nghĩa', 'Hải Phòng', '202 Tô Hiệu, Lê Chân'],
  ['Bến xe Trung tâm Đà Nẵng', 'Đà Nẵng', 'Tôn Đức Thắng, Liên Chiểu'],
  ['Bến xe Cần Thơ', 'Cần Thơ', 'QL91B, Ninh Kiều'],
  ['Bến xe Vũng Tàu', 'Bà Rịa - Vũng Tàu', '192 Nam Kỳ Khởi Nghĩa, Vũng Tàu'],
];
// [from, to, phút, km, giá, giờ khởi hành (giờ VN)]
const ROUTES = [
  ['Bến xe Miền Đông', 'Bến xe Vũng Tàu', 120, 95, 150000, [7, 19]],
  ['Bến xe Vũng Tàu', 'Bến xe Miền Đông', 120, 95, 150000, [9, 21]],
  ['Bến xe Miền Đông', 'Bến xe Cần Thơ', 210, 170, 180000, [6, 14, 22]],
  ['Bến xe Cần Thơ', 'Bến xe Miền Đông', 210, 170, 180000, [8, 16]],
  ['Bến xe Liên tỉnh Đà Lạt', 'Bến xe Miền Đông', 360, 300, 350000, [7, 21]],
  ['Bến xe Mỹ Đình', 'Bến xe Niệm Nghĩa', 120, 120, 120000, [6, 13, 18]],
  ['Bến xe Niệm Nghĩa', 'Bến xe Mỹ Đình', 120, 120, 120000, [8, 15]],
  ['Bến xe Mỹ Đình', 'Bến xe Trung tâm Đà Nẵng', 840, 770, 450000, [18]],
  ['Bến xe Trung tâm Đà Nẵng', 'Bến xe phía Nam Nha Trang', 600, 520, 380000, [20]],
];
const DAYS = 10;
const VN = 7 * 3600000;
const atVn = (dayOffset, hour, minute = 0) => {
  const d = new Date(Date.now() + VN); // "giờ tường" VN
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + dayOffset, hour, minute) - VN);
};

async function ensureStation(client, [name, province, address]) {
  let s = await db.one('SELECT id FROM stations WHERE name=$1 ORDER BY id LIMIT 1', [name], client);
  if (!s) s = await db.one('INSERT INTO stations(name,province,address) VALUES($1,$2,$3) RETURNING id', [name, province, address], client);
  let st = await db.one('SELECT id FROM stops WHERE station_id=$1 ORDER BY id LIMIT 1', [s.id], client);
  if (!st) st = await db.one(`INSERT INTO stops(station_id,name,address,province,stop_type) SELECT id,name,address,province,'both' FROM stations WHERE id=$1 RETURNING id`, [s.id], client);
  return { station: s.id, stop: st.id };
}

/* Mỗi xe cần sơ đồ ghế riêng: seats.bus_id chỉ trỏ tới MỘT xe nên không dùng chung layout giữa nhiều xe. */
async function cloneLayout(client, baseId, plate) {
  const l = await db.one(`INSERT INTO seat_layouts(name,total_floors,total_rows,total_cols,total_seats,description)
    SELECT $2,total_floors,total_rows,total_cols,total_seats,description FROM seat_layouts WHERE id=$1 RETURNING id`, [baseId, `Sơ đồ 40 chỗ - ${plate}`], client);
  await db.query(`INSERT INTO seats(layout_id,seat_code,floor,row_idx,col_idx,seat_type,price_surcharge)
    SELECT $2,seat_code,floor,row_idx,col_idx,seat_type,price_surcharge FROM seats WHERE layout_id=$1`, [baseId, l.id], client);
  return l.id;
}

async function content(client) {
  await client.query(`INSERT INTO news(title,slug,summary,content,status,published_at) VALUES
    ('Mở thêm 20 chuyến Hồ Chí Minh – Vũng Tàu dịp cuối năm','mo-them-chuyen-vung-tau','Tăng chuyến để đáp ứng nhu cầu đi biển cuối tuần.','Nhằm phục vụ nhu cầu đi lại dịp cuối năm, BusTicket tăng thêm 20 chuyến mỗi tuần trên tuyến Hồ Chí Minh – Vũng Tàu. Hành khách có thể đặt vé trực tuyến và chọn điểm đón thuận tiện.','published',now()-interval '2 days'),
    ('Hướng dẫn đặt vé online trong 3 bước','huong-dan-dat-ve','Tìm chuyến, chọn ghế, thanh toán – vé điện tử gửi ngay qua email.','Bước 1: tìm chuyến theo điểm đi, điểm đến và ngày. Bước 2: chọn ghế trên sơ đồ trực quan. Bước 3: nhập thông tin và thanh toán. Vé điện tử kèm mã QR sẽ được gửi qua email.','published',now()-interval '5 days'),
    ('Chính sách hủy vé mới áp dụng từ tháng 12','chinh-sach-huy-ve-moi','Hoàn tiền theo mốc thời gian trước giờ khởi hành.','Hủy trước 24 giờ hoàn 100%, từ 6 đến dưới 24 giờ hoàn 50%, dưới 6 giờ không hoàn tiền.','published',now()-interval '8 days'),
    ('Tuyến Hà Nội – Đà Nẵng giường nằm cao cấp','tuyen-ha-noi-da-nang','Xe giường nằm 2 tầng, khởi hành mỗi ngày.','Tuyến Hà Nội – Đà Nẵng khởi hành 18:00 mỗi ngày với xe giường nằm hai tầng, có chăn, nước uống và điểm dừng nghỉ.','published',now()-interval '12 days'),
    ('Bản nháp: chương trình tri ân khách hàng','ban-nhap-tri-an','Đang soạn.','Nội dung đang được hoàn thiện.','draft',NULL)
    ON CONFLICT(slug) DO NOTHING`);
  await client.query(`INSERT INTO promotions(title,description,code,discount_label,discount_type,discount_value,max_discount_amount,min_order_amount,start_at,end_at,start_date,end_date,usage_limit,is_active,status)
    SELECT v.title,v.d,v.code,v.label,v.t,v.val,v.mx,v.mn,now()-interval '1 day',now()+interval '30 days',now()-interval '1 day',now()+interval '30 days',500,true,'active' FROM (VALUES
    ('Giảm 10% chuyến cuối tuần','Áp dụng đơn từ 300.000đ','WEEKEND10','Giảm 10%','percent',10,50000,300000),
    ('Giảm 30.000đ cho khách mới','Dành cho lần đặt vé đầu tiên','NEWBUS30','Giảm 30K','fixed',30000,NULL::int,100000),
    ('Đi nhóm giảm 15%','Từ 4 vé trở lên','GROUP15','Giảm 15%','percent',15,100000,600000)
    ) AS v(title,d,code,label,t,val,mx,mn) WHERE NOT EXISTS(SELECT 1 FROM promotions p WHERE p.code=v.code)`);
  await client.query(`INSERT INTO faqs(question,answer,display_order,is_active,category)
    SELECT v.q,v.a,v.o,true,v.c FROM (VALUES
    ('Giữ chỗ được bao lâu?','Ghế được giữ trong 10 phút kể từ khi bạn xác nhận thông tin; quá hạn đơn tự động hết hạn.',3,'Đặt vé'),
    ('Thanh toán bằng hình thức nào?','Hệ thống mô phỏng cổng thanh toán (thẻ/ví điện tử). Vé được phát hành sau khi thanh toán thành công.',4,'Thanh toán'),
    ('Tôi nhận vé ở đâu?','Vé điện tử kèm mã QR được gửi qua email và xem lại tại trang Vé của tôi hoặc Tra cứu vé.',5,'Vé'),
    ('Tra cứu vé khi không có tài khoản?','Vào mục Tra cứu vé, nhập mã đặt chỗ cùng email hoặc số điện thoại đã dùng khi đặt.',6,'Vé'),
    ('Có thể đổi điểm đón không?','Điểm đón/trả được chọn khi đặt vé. Vui lòng hủy và đặt lại nếu cần thay đổi.',7,'Đặt vé')
    ) AS v(q,a,o,c) WHERE NOT EXISTS(SELECT 1 FROM faqs f WHERE f.question=v.q)`);
  await client.query(`UPDATE faqs SET category='Đặt vé' WHERE category IS NULL`);
  await client.query(`INSERT INTO policies(title,slug,content,policy_type,is_active) VALUES
    ('Điều khoản sử dụng','dieu-khoan','Khi sử dụng BusTicket, bạn đồng ý cung cấp thông tin chính xác và tuân thủ quy định vận chuyển của nhà xe.','terms',true),
    ('Chính sách bảo mật','bao-mat','Thông tin cá nhân chỉ được dùng để xử lý đặt vé và gửi vé điện tử, không chia sẻ cho bên thứ ba.','privacy',true),
    ('Chính sách thanh toán','thanh-toan','Thanh toán mô phỏng; đơn chỉ được xác nhận khi thanh toán thành công trong thời gian giữ chỗ.','payment',true)
    ON CONFLICT(slug) DO NOTHING`);
}

async function catalogAndTrips(client) {
  const loc = {};
  for (const s of STATIONS) loc[s[0]] = await ensureStation(client, s);
  for (const n of ['Bến xe Miền Đông', 'Bến xe Liên tỉnh Đà Lạt', 'Bến xe phía Nam Nha Trang']) {
    loc[n] = await ensureStation(client, [n, '', '']);
  }
  const layout = await db.one(`SELECT id FROM seat_layouts WHERE name='Xe demo 40 chỗ'`, [], client);
  const staff = await db.one("SELECT id FROM users WHERE role='staff' ORDER BY id LIMIT 1", [], client);
  let n = 0;
  for (const [i, [from, to, mins, km, price, hours]] of ROUTES.entries()) {
    const o = loc[from], d = loc[to];
    let route = await db.one('SELECT id FROM routes WHERE origin_station_id=$1 AND destination_station_id=$2 ORDER BY id LIMIT 1', [o.station, d.station], client);
    if (!route) route = await db.one(`INSERT INTO routes(code,name,origin_station_id,destination_station_id,estimated_duration_mins,distance_km,base_price,status)
      VALUES($1,$2,$3,$4,$5,$6,$7,'active') RETURNING id`, [`R${String(i + 10).padStart(3, '0')}`, `${from.replace('Bến xe ', '')} - ${to.replace('Bến xe ', '')}`, o.station, d.station, mins, km, price], client);
    await db.query(`INSERT INTO route_stops(route_id,stop_id,stop_order,arrival_offset_mins,stop_type,is_customer_selectable)
      SELECT $1,$2,1,0,'pickup',true WHERE NOT EXISTS(SELECT 1 FROM route_stops WHERE route_id=$1 AND stop_order=1)`, [route.id, o.stop], client);
    await db.query(`INSERT INTO route_stops(route_id,stop_id,stop_order,arrival_offset_mins,stop_type,is_customer_selectable)
      SELECT $1,$2,2,$3,'dropoff',true WHERE NOT EXISTS(SELECT 1 FROM route_stops WHERE route_id=$1 AND stop_order=2)`, [route.id, d.stop, mins], client);
    const plate = `5${i}B-${String(100 + i)}.${String(20 + i)}`;
    let bus = await db.one('SELECT id FROM buses WHERE license_plate=$1', [plate], client);
    if (!bus) bus = await db.one(`INSERT INTO buses(license_plate,bus_name,bus_type,status,seat_layout_id,brand)
      VALUES($1,$2,'sleeper','active',$3,'Bus Ticket') RETURNING id`, [plate, `Xe ${i + 1} - ${route.id}`, await cloneLayout(client, layout.id, plate)], client);
    for (let day = 1; day <= DAYS; day++) {
      for (const h of hours) {
        const dep = atVn(day, h), arr = new Date(dep.getTime() + mins * 60000);
        const code = `T${route.id}-${dep.toISOString().slice(2, 10).replace(/-/g, '')}-${String(h).padStart(2, '0')}`;
        if (await db.one('SELECT 1 FROM trips WHERE trip_code=$1', [code], client)) continue;
        const trip = await db.one(`INSERT INTO trips(trip_code,route_id,bus_id,departure_at,arrival_at,base_price,status) VALUES($1,$2,$3,$4,$5,$6,'active') RETURNING id`, [code, route.id, bus.id, dep, arr, price], client);
        await db.query(`INSERT INTO trip_stops(trip_id,stop_id,stop_type,stop_order,scheduled_at) VALUES($1,$2,'pickup',1,$3),($1,$4,'dropoff',2,$5)`, [trip.id, o.stop, dep, d.stop, arr], client);
        if (staff) await db.query('INSERT INTO trip_staff(trip_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [trip.id, staff.id], client);
        await db.query(`INSERT INTO trip_seats(trip_id,seat_id,status) SELECT $1,id,'available' FROM seats WHERE bus_id=$2 AND is_active ON CONFLICT(trip_id,seat_id) DO NOTHING`, [trip.id, bus.id], client);
        n++;
      }
    }
  }
  // Chuyến bản nháp (admin chưa mở bán) + chuyến sắp khởi hành để demo soát vé
  const r1 = await db.one(`SELECT r.id,r.base_price,r.estimated_duration_mins m,o.id AS os,d.id AS ds FROM routes r JOIN stops o ON o.station_id=r.origin_station_id JOIN stops d ON d.station_id=r.destination_station_id WHERE r.code='R010' ORDER BY o.id,d.id LIMIT 1`, [], client);
  for (const [code, plate, minsAhead, status] of [['DEMO-CHECKIN', '51B-CHECKIN', 90, 'active'], ['DEMO-DRAFT', '51B-DRAFT', 60 * 24 * 12, 'draft']]) {
    if (!r1 || await db.one('SELECT 1 FROM trips WHERE trip_code=$1', [code], client)) continue;
    let bus = await db.one('SELECT id FROM buses WHERE license_plate=$1', [plate], client);
    if (!bus) bus = await db.one(`INSERT INTO buses(license_plate,bus_name,bus_type,status,seat_layout_id,brand) VALUES($1,$2,'sleeper','active',$3,'Bus Ticket') RETURNING id`, [plate, `Xe ${code}`, await cloneLayout(client, layout.id, plate)], client);
    const dep = new Date(Date.now() + minsAhead * 60000), arr = new Date(dep.getTime() + r1.m * 60000);
    const trip = await db.one(`INSERT INTO trips(trip_code,route_id,bus_id,departure_at,arrival_at,base_price,status) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id`, [code, r1.id, bus.id, dep, arr, r1.base_price, status], client);
    await db.query(`INSERT INTO trip_stops(trip_id,stop_id,stop_type,stop_order,scheduled_at) VALUES($1,$2,'pickup',1,$3),($1,$4,'dropoff',2,$5)`, [trip.id, r1.os, dep, r1.ds, arr], client);
    if (staff) await db.query('INSERT INTO trip_staff(trip_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [trip.id, staff.id], client);
    await db.query(`INSERT INTO trip_seats(trip_id,seat_id,status) SELECT $1,id,'available' FROM seats WHERE bus_id=$2 AND is_active ON CONFLICT(trip_id,seat_id) DO NOTHING`, [trip.id, bus.id], client);
  }
  return n;
}

/* Chuyến demo soát vé luôn "sắp khởi hành": dời giờ nếu đã trôi qua. */
async function retimeCheckinTrip() {
  await db.query(`UPDATE trips t SET departure_at = now() + interval '90 minutes',
      arrival_at = now() + interval '90 minutes' + (r.estimated_duration_mins || ' minutes')::interval
    FROM routes r WHERE r.id = t.route_id AND t.trip_code = 'DEMO-CHECKIN' AND t.departure_at < now() + interval '30 minutes'`);
  await db.query(`UPDATE trip_stops ts SET scheduled_at = CASE WHEN ts.stop_order = 1 THEN t.departure_at ELSE t.arrival_at END
    FROM trips t WHERE t.id = ts.trip_id AND t.trip_code = 'DEMO-CHECKIN'`);
}

async function sampleBookings() {
  if ((await db.one('SELECT count(*)::int c FROM bookings')).c > 0) return 0;
  const bookings = require('../../src/modules/bookings/bookings.service');
  const customer = await db.one("SELECT id,full_name,email FROM users WHERE role='customer' ORDER BY id LIMIT 1");
  const trips = await db.many(`SELECT id,trip_code FROM trips WHERE status='active' AND departure_at>now() ORDER BY (trip_code='DEMO-CHECKIN') DESC, departure_at LIMIT 8`);
  const make = async (trip, seatN, userId, contact, status) => {
    const seats = await db.many(`SELECT id FROM trip_seats WHERE trip_id=$1 AND status='available' ORDER BY id LIMIT $2`, [trip.id, seatN]);
    const ts = await db.many('SELECT id,stop_type FROM trip_stops WHERE trip_id=$1 ORDER BY stop_order', [trip.id]);
    const b = await bookings.createBooking({ tripId: trip.id, tripSeatIds: seats.map((s) => s.id), userId, contact,
      pickupTripStopId: ts.find((x) => x.stop_type === 'pickup').id, dropoffTripStopId: ts.find((x) => x.stop_type === 'dropoff').id,
      passengers: seats.map((s, i) => ({ trip_seat_id: s.id, name: `${contact.name}${seatN > 1 ? ' ' + (i + 1) : ''}`, phone: contact.phone })) });
    const code = b.booking_code || b.code;
    if (status === 'confirmed' || status === 'cancelled') await bookings.confirmPayment({ code, result: 'success' });
    if (status === 'cancelled') await bookings.cancelBooking({ code, reason: 'Khách đổi kế hoạch' });
    return code;
  };
  const c = { name: customer.full_name, email: customer.email, phone: '0901234567' };
  const guest = { name: 'Nguyễn Văn Khách', email: 'khach.vanglai@example.com', phone: '0912345678' };
  const out = [];
  out.push(['customer confirmed (sắp soát vé)', await make(trips[0], 2, customer.id, c, 'confirmed')]);
  out.push(['customer confirmed', await make(trips[1], 1, customer.id, c, 'confirmed')]);
  out.push(['customer confirmed', await make(trips[2], 3, customer.id, c, 'confirmed')]);
  out.push(['customer cancelled', await make(trips[3], 2, customer.id, c, 'cancelled')]);
  out.push(['customer pending', await make(trips[4], 1, customer.id, c, 'pending')]);
  out.push(['guest confirmed (khach.vanglai@example.com)', await make(trips[5], 2, null, guest, 'confirmed')]);
  out.push(['guest confirmed', await make(trips[6], 4, null, { ...guest, name: 'Trần Thị Mẫu', email: 'mau@example.com', phone: '0988777666' }, 'confirmed')]);
  // Rải ngày thanh toán trong 10 ngày qua để biểu đồ doanh thu có dữ liệu
  await db.query(`UPDATE payments SET paid_at = now() - ((id*37) % 10) * interval '1 day' - interval '2 hours', created_at = paid_at WHERE status IN ('success','refunded') AND paid_at IS NOT NULL`);
  await db.query(`UPDATE bookings b SET created_at = COALESCE((SELECT min(paid_at) FROM payments p WHERE p.booking_id=b.id), created_at) - interval '5 minutes'`);
  console.log('Đơn mẫu:'); out.forEach(([k, v]) => console.log('  ', v, '-', k));
  return out.length;
}

async function run() {
  await db.withTransaction(async (client) => { await content(client); const n = await catalogAndTrips(client); console.log(`Đã tạo ${n} chuyến demo.`); });
  await sampleBookings();
  await retimeCheckinTrip();
}
module.exports = { run };
