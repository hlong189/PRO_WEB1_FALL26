'use strict';
require('dotenv').config();
const bcrypt = require('bcrypt');
const db = require('../../src/config/db');

async function seed() {
  const passwords = await Promise.all(['Demo1234!', 'Demo1234!', 'Demo1234!'].map((p) => bcrypt.hash(p, 10)));
  await db.withTransaction(async (client) => {
    const users = [
      ['Quản trị viên Demo', 'admin@bus.local', 'admin', passwords[0]],
      ['Nhân viên Demo', 'staff@bus.local', 'staff', passwords[1]],
      ['Khách hàng Demo', 'customer@bus.local', 'customer', passwords[2]],
    ];
    for (const [name, email, role, hash] of users) await client.query(
      `INSERT INTO users(full_name,email,password_hash,role,status,email_verified_at)
       VALUES($1,$2,$3,$4,'active',now()) ON CONFLICT(lower(email)) DO NOTHING`, [name,email,hash,role]);

    const stations = [];
    for (const [name, province, address] of [
      ['Bến xe Miền Đông', 'TP. Hồ Chí Minh', '292 Đinh Bộ Lĩnh, Bình Thạnh'],
      ['Bến xe Liên tỉnh Đà Lạt', 'Lâm Đồng', '01 Tô Hiến Thành, Đà Lạt'],
      ['Bến xe phía Nam Nha Trang', 'Khánh Hòa', '20 đường 23/10, Nha Trang'],
    ]) {
      const prior = await db.one('SELECT id FROM stations WHERE name=$1 ORDER BY id LIMIT 1', [name], client);
      const row = prior || await db.one(`INSERT INTO stations(name,province,address) VALUES($1,$2,$3) RETURNING id`, [name,province,address], client);
      const existing = row;
      stations.push(existing.id);
    }
    const stops = [];
    for (const id of stations) {
      const row = await db.one(`INSERT INTO stops(station_id,name,address,province,stop_type)
        SELECT id,name,address,province,'both' FROM stations WHERE id=$1
        ON CONFLICT DO NOTHING RETURNING id`, [id], client);
      const existing = row || await db.one('SELECT id FROM stops WHERE station_id=$1 ORDER BY id LIMIT 1', [id], client);
      stops.push(existing.id);
    }

    let layout = await db.one('SELECT id FROM seat_layouts WHERE name=$1', ['Xe demo 40 chỗ'], client);
    if (!layout) {
      layout = await db.one(`INSERT INTO seat_layouts(name,total_floors,total_rows,total_cols,total_seats,description)
        VALUES('Xe demo 40 chỗ',2,10,4,40,'Sơ đồ hai tầng dùng cho dữ liệu demo') RETURNING id`, [], client);
      const rows = [];
      for (let i=1; i<=40; i++) rows.push(`($1,$${rows.length*5+2},$${rows.length*5+3},$${rows.length*5+4},$${rows.length*5+5},$${rows.length*5+6},0)`);
      const values = [layout.id];
      for (let i=1; i<=40; i++) values.push(`G${String(i).padStart(2,'0')}`, i <= 20 ? 1 : 2, Math.ceil((i%20 || 20)/4), ((i-1)%4)+1, 'sleeper');
      await client.query(`INSERT INTO seats(layout_id,seat_code,floor,row_idx,col_idx,seat_type,price_surcharge) VALUES ${rows.join(',')}`, values);
    }
    let bus = await db.one('SELECT id FROM buses WHERE license_plate=$1', ['51B-DEMO'], client);
    if (!bus) bus = await db.one(`INSERT INTO buses(license_plate,bus_name,bus_type,status,seat_layout_id,brand)
      VALUES('51B-DEMO','Xe demo 40 chỗ','sleeper','active',$1,'Bus Ticket') RETURNING id`, [layout.id], client);

    const routePairs = [[stations[0],stations[1],stops[0],stops[1],'Hồ Chí Minh – Đà Lạt'],[stations[0],stations[2],stops[0],stops[2],'Hồ Chí Minh – Nha Trang']];
    const nowPlus = (days) => new Date(Date.now()+days*86400000);
    const staff = await db.one("SELECT id FROM users WHERE role='staff' ORDER BY id LIMIT 1", [], client);
    for (const [idx,[origin,destination,pickup,dropoff,label]] of routePairs.entries()) {
      const d0 = 2 + idx; // mỗi tuyến một ngày khác nhau: cùng một xe không được chạy 2 chuyến trùng giờ
      let route = await db.one('SELECT id FROM routes WHERE origin_station_id=$1 AND destination_station_id=$2 ORDER BY id LIMIT 1',[origin,destination],client);
      if (!route) route = await db.one(`INSERT INTO routes(code,origin_station_id,destination_station_id,estimated_duration_mins,distance_km,base_price,status)
        VALUES($1,$2,$3,360,300,350000,'active') RETURNING id`, [label.replaceAll(' ','').slice(0,36),origin,destination], client);
      await db.query(`INSERT INTO route_stops(route_id,stop_id,stop_order,arrival_offset_mins,stop_type,is_customer_selectable)
        VALUES($1,$2,1,0,'pickup',true),($1,$3,2,360,'dropoff',true) ON CONFLICT DO NOTHING`, [route.id,pickup,dropoff], client);
      let trip = await db.one('SELECT id FROM trips WHERE route_id=$1 AND trip_code=$2',[route.id,`DEMO-${route.id}`],client);
      if (!trip) trip = await db.one(`INSERT INTO trips(trip_code,route_id,bus_id,departure_at,arrival_at,base_price,status)
        VALUES($1,$2,$3,$4,$5,350000,'active') RETURNING id`, [`DEMO-${route.id}`,route.id,bus.id,nowPlus(d0),nowPlus(d0+0.25)],client);
      await db.query(`INSERT INTO trip_stops(trip_id,stop_id,stop_type,stop_order,scheduled_at)
        VALUES($1,$2,'pickup',1,$3),($1,$4,'dropoff',2,$5) ON CONFLICT DO NOTHING`, [trip.id,pickup,nowPlus(d0),dropoff,nowPlus(d0+0.25)],client);
      if (staff) await db.query('INSERT INTO trip_staff(trip_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[trip.id,staff.id],client);
      await db.query(`INSERT INTO trip_seats(trip_id,seat_id,status)
        SELECT $1,id,'available' FROM seats WHERE bus_id=$2 AND is_active ON CONFLICT(trip_id,seat_id) DO NOTHING`,[trip.id,bus.id],client);
    }
    await db.query(`INSERT INTO cancellation_rules(min_hours_before_departure,refund_percent,description,is_active)
      VALUES(24,100,'Hủy trước ít nhất 24 giờ',true),(6,50,'Hủy từ 6 đến dưới 24 giờ',true),(0,0,'Hủy dưới 6 giờ',true)
      ON CONFLICT(min_hours_before_departure) DO NOTHING`);
    await db.query(`INSERT INTO faqs(question,answer,display_order,is_active)
      SELECT v.question,v.answer,v.display_order,true FROM (VALUES
      ('Tôi có cần tài khoản để đặt vé không?','Không. Bạn có thể đặt vé với tư cách khách và tra cứu bằng mã đặt chỗ.',1),
      ('Tôi có thể hủy vé không?','Vé được hủy theo chính sách và thời gian còn lại trước giờ khởi hành.',2)
      ) AS v(question,answer,display_order) WHERE NOT EXISTS(SELECT 1 FROM faqs f WHERE f.question=v.question)`);
    await db.query(`INSERT INTO policies(title,slug,content,policy_type,is_active) VALUES
      ('Chính sách đặt và hủy vé','dat-va-huy-ve','Vé được hủy theo thời gian còn lại trước giờ khởi hành.','cancellation',true)
      ON CONFLICT(slug) DO NOTHING`);
  });
}

seed().then(() => require('./demo-data').run()).then(() => { console.log('Seed demo đã sẵn sàng.'); return db.pool.end(); })
  .catch(async (error) => { console.error('Seed thất bại:', error); await db.pool.end(); process.exitCode = 1; });
