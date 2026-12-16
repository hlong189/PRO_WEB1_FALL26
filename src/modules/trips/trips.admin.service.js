'use strict';
const db = require('../../config/db');
const { E, AppError } = require('../../utils/errors');
const { vnDateString, vnDayRange, vnParts } = require('../../utils/datetime');
const base = require('./trips.service');

const STATUS_FLOW = {
  draft: ['active', 'cancelled'],
  active: ['departed', 'cancelled'],
  departed: ['completed'],
  completed: [],
  cancelled: [],
};
const pad = (n) => String(n).padStart(2, '0');

/* ----------------------------- Danh sách ----------------------------- */

function listFilters(q) {
  const where = [];
  const params = [];
  const add = (sql, v) => { params.push(v); where.push(sql.replace('?', `$${params.length}`)); };
  const term = String(q.q || '').trim().slice(0, 80);
  if (term) {
    params.push(`%${term.replace(/[\\%_]/g, (c) => '\\' + c)}%`);
    const i = params.length;
    where.push(`(t.trip_code ILIKE $${i} OR vn_unaccent(r.name) LIKE vn_unaccent($${i}) OR b.license_plate ILIKE $${i} OR vn_unaccent(coalesce(b.operator,'')) LIKE vn_unaccent($${i}))`);
  }
  if (Number.isInteger(Number(q.route_id)) && Number(q.route_id) > 0) add('t.route_id = ?', Number(q.route_id));
  if (/^\d{4}-\d{2}-\d{2}$/.test(q.date || '')) {
    const { start, end } = vnDayRange(q.date);
    params.push(start, end);
    where.push(`t.departure_at >= $${params.length - 1} AND t.departure_at < $${params.length}`);
  }
  return { where, params };
}

const LIST_FROM = `FROM trips t JOIN routes r ON r.id = t.route_id
  JOIN stations os ON os.id = r.origin_station_id JOIN stations ds ON ds.id = r.destination_station_id
  JOIN buses b ON b.id = t.bus_id`;

async function listTrips(q, { page, limit, offset }) {
  const f = listFilters(q);
  const status = ['draft', 'active', 'departed', 'completed', 'cancelled'].includes(q.status) ? q.status : '';
  const where = [...f.where];
  const params = [...f.params];
  if (status) { params.push(status); where.push(`t.status = $${params.length}`); }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = (await db.one(`SELECT count(*)::int AS n ${LIST_FROM} ${whereSql}`, params)).n;
  const items = await db.many(
    `SELECT t.id, t.trip_code, t.departure_at, t.arrival_at, t.base_price, t.status, r.name AS route_name,
            os.province AS origin_province, ds.province AS destination_province,
            b.license_plate, b.bus_type, b.operator,
            (SELECT count(*)::int FROM seats s WHERE s.bus_id = b.id AND s.is_active) AS seat_count
       ${LIST_FROM} ${whereSql}
      ORDER BY t.departure_at DESC, t.id DESC LIMIT ${limit} OFFSET ${offset}`,
    params
  );
  // Đếm theo trạng thái (theo bộ lọc q/route/date, không theo tab)
  const counts = { all: 0, draft: 0, active: 0, departed: 0, completed: 0, cancelled: 0 };
  const rows = await db.many(`SELECT t.status, count(*)::int AS n ${LIST_FROM} ${f.where.length ? 'WHERE ' + f.where.join(' AND ') : ''} GROUP BY t.status`, f.params);
  rows.forEach((r) => { counts[r.status] = r.n; counts.all += r.n; });
  const now = vnParts(new Date());
  const monthStart = new Date(`${now.year}-${pad(now.month)}-01T00:00:00+07:00`);
  const monthEnd = new Date(now.month === 12 ? `${now.year + 1}-01-01T00:00:00+07:00` : `${now.year}-${pad(now.month + 1)}-01T00:00:00+07:00`);
  const month = (await db.one(`SELECT count(*)::int AS n FROM trips WHERE departure_at >= $1 AND departure_at < $2`, [monthStart, monthEnd])).n;
  return { items, total, counts, month, monthLabel: `${pad(now.month)}/${now.year}` };
}

/* ----------------------------- Dữ liệu cho form ----------------------------- */

async function formOptions() {
  const [routes, buses, stops, staff] = await Promise.all([
    db.many(`SELECT r.id, r.name, r.estimated_duration_minutes FROM routes r WHERE r.is_active ORDER BY r.name`),
    db.many(
      `SELECT b.id, b.license_plate, b.operator, b.bus_type, b.status,
              (SELECT count(*)::int FROM seats s WHERE s.bus_id = b.id AND s.is_active) AS seat_count
         FROM buses b WHERE b.status = 'active' ORDER BY b.license_plate`
    ),
    db.many(
      `SELECT s.id, s.name, s.stop_type, st.name AS station_name, st.province
         FROM stops s JOIN stations st ON st.id = s.station_id
        WHERE s.is_active AND st.is_active ORDER BY st.province, st.name, s.name`
    ),
    db.many(`SELECT id, full_name, email FROM users WHERE role = 'staff' AND status = 'active' ORDER BY full_name`),
  ]);
  return { routes, buses, stops, staff };
}

/** Gợi ý điểm đón/dừng nghỉ/trả từ các bến dọc tuyến. */
async function routeDefaults(routeId) {
  const route = await db.one(`SELECT id, name, estimated_duration_minutes FROM routes WHERE id = $1 AND is_active`, [routeId]);
  if (!route) throw E.notFound('Không tìm thấy tuyến đường');
  const rs = await db.many(
    `SELECT rs.stop_order, rs.offset_minutes, st.id AS station_id, st.name AS station_name, st.station_kind
       FROM route_stops rs JOIN stations st ON st.id = rs.station_id
      WHERE rs.route_id = $1 ORDER BY rs.stop_order`,
    [routeId]
  );
  const stops = [];
  for (let i = 0; i < rs.length; i += 1) {
    const x = rs[i];
    const type = i === 0 ? 'pickup' : i === rs.length - 1 ? 'dropoff' : x.station_kind === 'rest' ? 'rest' : null;
    if (!type) continue;
    const want = type === 'pickup' ? ['pickup', 'both'] : type === 'dropoff' ? ['dropoff', 'both'] : ['rest'];
    const s = await db.one(
      `SELECT id, name FROM stops WHERE station_id = $1 AND is_active AND stop_type = ANY($2) ORDER BY (stop_type = $3) DESC, id LIMIT 1`,
      [x.station_id, want, type]
    );
    if (!s) continue;
    stops.push({ stop_id: s.id, label: s.name, stop_type: type, offset_minutes: x.offset_minutes, rest_minutes: type === 'rest' ? 15 : null });
  }
  return { route, stops };
}

/* ----------------------------- Xung đột lịch xe ----------------------------- */

async function findBusConflicts(busId, dep, arr, excludeTripId = 0, client) {
  return db.many(
    `SELECT t.id, t.trip_code, t.status, t.departure_at, t.arrival_at, r.name AS route_name
       FROM trips t JOIN routes r ON r.id = t.route_id
      WHERE t.bus_id = $1 AND t.status <> 'cancelled' AND t.id <> $4
        AND tstzrange(t.departure_at, t.arrival_at) && tstzrange($2, $3)
      ORDER BY t.departure_at`,
    [busId, dep, arr, excludeTripId],
    client
  );
}

/** Xe khác khả dụng trong khoảng thời gian (ưu tiên cùng loại xe với xe đang chọn). */
async function alternativeBuses(busId, dep, arr, excludeTripId = 0) {
  return db.many(
    `SELECT b.id, b.license_plate, b.operator, b.bus_type,
            (SELECT count(*)::int FROM seats s WHERE s.bus_id = b.id AND s.is_active) AS seat_count
       FROM buses b
      WHERE b.status = 'active' AND b.id <> $1
        AND NOT EXISTS (SELECT 1 FROM trips t WHERE t.bus_id = b.id AND t.status <> 'cancelled' AND t.id <> $4
                         AND tstzrange(t.departure_at, t.arrival_at) && tstzrange($2, $3))
      ORDER BY (b.bus_type = (SELECT bus_type FROM buses WHERE id = $1)) DESC, b.license_plate
      LIMIT 3`,
    [busId, dep, arr, excludeTripId]
  );
}

<<<<<<< HEAD
=======

/* ----------------------------- Tính khả thi của xe (vị trí + thời gian nghỉ) ----------------------------- */

const MIN_REST_MINUTES = 60; // thời gian nghỉ tối thiểu giữa hai chuyến liên tiếp của một xe
const fmtDT = (d) => { const p = vnParts(new Date(d)); return `${pad(p.hours)}:${pad(p.minutes)} ${pad(p.day)}/${pad(p.month)}`; };

/**
 * Trả về danh sách lý do xe KHÔNG thể chạy chuyến (tuyến, giờ đi, giờ đến). Rỗng = xe phù hợp.
 * Quy tắc: không trùng lịch; xe phải đang ở tỉnh xuất phát (theo chuyến liền trước);
 * nghỉ tối thiểu MIN_REST_MINUTES; chuyến liền sau phải xuất phát từ tỉnh mà xe sẽ đến.
 */
async function busProblems(busId, routeId, dep, arr, excludeId = 0, client) {
  const route = await db.one(
    `SELECT os.province AS o_prov, ds.province AS d_prov
       FROM routes r JOIN stations os ON os.id = r.origin_station_id JOIN stations ds ON ds.id = r.destination_station_id WHERE r.id = $1`,
    [routeId], client
  );
  if (!route) return [];
  const problems = [];
  const overlap = await findBusConflicts(busId, dep, arr, excludeId, client);
  if (overlap.length) problems.push({ code: 'overlap', message: `Trùng lịch với chuyến ${overlap[0].trip_code} (${fmtDT(overlap[0].departure_at)} → ${fmtDT(overlap[0].arrival_at)})` });
  const sel = `SELECT t.trip_code, t.departure_at, t.arrival_at, os.province AS o_prov, ds.province AS d_prov
                 FROM trips t JOIN routes r ON r.id = t.route_id
                 JOIN stations os ON os.id = r.origin_station_id JOIN stations ds ON ds.id = r.destination_station_id
                WHERE t.bus_id = $1 AND t.status <> 'cancelled' AND t.id <> $2`;
  const prev = await db.one(`${sel} AND t.arrival_at <= $3 ORDER BY t.arrival_at DESC LIMIT 1`, [busId, excludeId, dep], client);
  if (prev) {
    if (prev.d_prov !== route.o_prov) problems.push({ code: 'location', message: `Xe đang ở ${prev.d_prov} (kết thúc chuyến ${prev.trip_code} lúc ${fmtDT(prev.arrival_at)}), không thể xuất phát từ ${route.o_prov}` });
    else if ((new Date(dep) - new Date(prev.arrival_at)) / 60000 < MIN_REST_MINUTES) problems.push({ code: 'rest', message: `Xe vừa kết thúc chuyến ${prev.trip_code} lúc ${fmtDT(prev.arrival_at)}, cần nghỉ tối thiểu ${MIN_REST_MINUTES} phút` });
  }
  const next = await db.one(`${sel} AND t.departure_at >= $3 ORDER BY t.departure_at ASC LIMIT 1`, [busId, excludeId, arr], client);
  if (next) {
    if (next.o_prov !== route.d_prov) problems.push({ code: 'location', message: `Xe đã có chuyến ${next.trip_code} xuất phát từ ${next.o_prov} lúc ${fmtDT(next.departure_at)}, không kịp quay về từ ${route.d_prov}` });
    else if ((new Date(next.departure_at) - new Date(arr)) / 60000 < MIN_REST_MINUTES) problems.push({ code: 'rest', message: `Chuyến ${next.trip_code} của xe khởi hành lúc ${fmtDT(next.departure_at)}, không đủ ${MIN_REST_MINUTES} phút nghỉ` });
  }
  return problems;
}

/** Mọi xe đang hoạt động kèm trạng thái phù hợp/lý do (cho ô chọn xe). */
async function busOptions(routeId, dep, arr, excludeId = 0) {
  const buses = await db.many(`SELECT id FROM buses WHERE status = 'active' ORDER BY license_plate`);
  const out = {};
  for (const b of buses) {
    const pr = await busProblems(b.id, routeId, dep, arr, excludeId);
    out[b.id] = pr.map((x) => x.message);
  }
  return out;
}

async function assertBusFeasible(client, d, excludeId = 0) {
  const pr = await busProblems(d.bus_id, d.route_id, d.departure_at, d.arrival_at, excludeId, client);
  const other = pr.filter((x) => x.code !== 'overlap');
  if (pr.some((x) => x.code === 'overlap')) await throwBusConflict(d.bus_id, d.departure_at, d.arrival_at, excludeId);
  if (other.length) throw E.validation([{ field: 'bus_id', message: other[0].message }]);
}

>>>>>>> 440519b (Cap nhat source code moi)
/* ----------------------------- Đọc 1 chuyến ----------------------------- */

async function getForAdmin(id) {
  const trip = await base.getTripDetail(id, { includeDraft: true });
  if (!trip) return null;
  trip.staff = await db.many(
    `SELECT u.id, u.full_name, u.email FROM trip_staff s JOIN users u ON u.id = s.user_id WHERE s.trip_id = $1 ORDER BY u.full_name`,
    [trip.id]
  );
  const stat = await db.one(
    `SELECT count(*) FILTER (WHERE status IN ('pending','confirmed'))::int AS active_bookings,
            coalesce((SELECT count(*) FROM booking_items bi JOIN bookings b2 ON b2.id = bi.booking_id WHERE b2.trip_id = $1 AND b2.status IN ('pending','confirmed')),0)::int AS passengers,
            count(*) FILTER (WHERE status = 'confirmed')::int AS confirmed_bookings
       FROM bookings WHERE trip_id = $1`,
    [trip.id]
  );
  Object.assign(trip, stat);
  return trip;
}

/** Danh sách điều kiện trước khi mở bán (mockup 07). */
async function publishChecklist(trip) {
  const pickups = trip.stops.filter((s) => s.stop_type === 'pickup');
  const dropoffs = trip.stops.filter((s) => s.stop_type === 'dropoff');
  const orderOk = pickups.length > 0 && dropoffs.length > 0 && Math.min(...pickups.map((s) => s.stop_order)) < Math.max(...dropoffs.map((s) => s.stop_order));
  const conflicts = await findBusConflicts(trip.bus_id, trip.departure_at, trip.arrival_at, trip.id);
  return [
    { key: 'bus', ok: trip.bus_status === 'active' && trip.seat_count > 0, label: 'Đã chọn tuyến và phương tiện hoạt động' },
    { key: 'conflict', ok: conflicts.length === 0, label: 'Xe không trùng lịch chạy' },
    { key: 'stops', ok: orderOk, label: 'Đã thiết lập điểm đón và điểm trả, điểm đón đứng trước điểm trả' },
    { key: 'price', ok: Number.isInteger(trip.base_price) && trip.base_price > 0, label: 'Đã thiết lập giá vé hợp lệ' },
    { key: 'future', ok: new Date(trip.departure_at).getTime() > Date.now(), label: 'Giờ khởi hành ở tương lai' },
  ];
}

/* ----------------------------- Tạo / sửa ----------------------------- */

async function nextTripCode(client, dep) {
  const p = vnParts(dep);
  const prefix = `BT-${pad(p.day)}${pad(p.month)}-`;
  const row = await db.one(`SELECT count(*)::int AS n FROM trips WHERE trip_code LIKE $1`, [`${prefix}%`], client);
  let n = row.n + 1;
  for (let i = 0; i < 50; i += 1, n += 1) {
    const code = `${prefix}${pad(n)}`;
    const ex = await db.one(`SELECT 1 AS x FROM trips WHERE trip_code = $1`, [code], client);
    if (!ex) return code;
  }
  return `${prefix}${Date.now().toString(36).toUpperCase().slice(-4)}`;
}

/** Ném lỗi xung đột kèm chi tiết (để form hiển thị mockup 08). */
async function throwBusConflict(busId, dep, arr, excludeId) {
  const conflicts = await findBusConflicts(busId, dep, arr, excludeId);
  const alternatives = await alternativeBuses(busId, dep, arr, excludeId);
  throw new AppError(409, 'BUS_TIME_CONFLICT', 'Xe đang được gán cho một chuyến khác trong khoảng thời gian này', { data: { conflicts, alternatives } });
}

async function writeStopsAndStaff(client, tripId, stops, staffIds) {
  await db.query(`DELETE FROM trip_stops WHERE trip_id = $1`, [tripId], client);
  let order = 1;
  for (const s of stops) {
    await db.query(
      `INSERT INTO trip_stops (trip_id, stop_id, stop_type, stop_order, scheduled_at, rest_minutes) VALUES ($1,$2,$3,$4,$5,$6)`,
      [tripId, s.stop_id, s.stop_type, order, s.scheduled_at || null, s.stop_type === 'rest' ? s.rest_minutes || null : null],
      client
    );
    order += 1;
  }
  await db.query(`DELETE FROM trip_staff WHERE trip_id = $1`, [tripId], client);
  if (staffIds.length) {
    const ok = await db.many(`SELECT id FROM users WHERE id = ANY($1) AND role = 'staff' AND status = 'active'`, [staffIds], client);
    if (ok.length !== new Set(staffIds).size) throw E.validation([{ field: 'staff_ids', message: 'Nhân viên được chọn không hợp lệ' }]);
    for (const u of ok) await db.query(`INSERT INTO trip_staff (trip_id, user_id) VALUES ($1,$2)`, [tripId, u.id], client);
  }
}

function checkStops(stops) {
  const errors = [];
  const seen = new Set();
  stops.forEach((s, i) => {
    const k = `${s.stop_id}-${s.stop_type}`;
    if (seen.has(k)) errors.push({ field: `stops.${i}.stop_id`, message: 'Điểm bị lặp với cùng vai trò' });
    seen.add(k);
  });
  const pi = stops.findIndex((s) => s.stop_type === 'pickup');
  let di = -1;
  stops.forEach((s, i) => { if (s.stop_type === 'dropoff') di = i; });
  if (pi >= 0 && di >= 0 && pi > di) errors.push({ field: 'stops', message: 'Điểm đón phải đứng trước điểm trả trong hành trình' });
  return errors;
}

async function validateRefs(client, d) {
  const route = await db.one(`SELECT id, is_active FROM routes WHERE id = $1`, [d.route_id], client);
  if (!route || !route.is_active) throw E.validation([{ field: 'route_id', message: 'Tuyến đường không hợp lệ' }]);
  const bus = await db.one(`SELECT id, status FROM buses WHERE id = $1`, [d.bus_id], client);
  if (!bus || bus.status !== 'active') throw E.validation([{ field: 'bus_id', message: 'Xe không hợp lệ hoặc không hoạt động' }]);
  if (d.stops.length) {
    const ids = [...new Set(d.stops.map((s) => s.stop_id))];
    const found = await db.many(`SELECT id FROM stops WHERE id = ANY($1) AND is_active`, [ids], client);
    if (found.length !== ids.length) throw E.validation([{ field: 'stops', message: 'Có điểm đón/trả không tồn tại' }]);
  }
  const e = checkStops(d.stops);
  if (e.length) throw E.validation(e);
}

async function createTrip(d) {
  return db.withTransaction(async (client) => {
    await validateRefs(client, d);
    if (d.departure_at.getTime() <= Date.now()) throw E.validation([{ field: 'departure_at', message: 'Giờ khởi hành phải ở tương lai' }]);
<<<<<<< HEAD
=======
    await assertBusFeasible(client, d, 0);
>>>>>>> 440519b (Cap nhat source code moi)
    const code = await nextTripCode(client, d.departure_at);
    let trip;
    try {
      await client.query('SAVEPOINT ins');
      trip = (
        await db.query(
          `INSERT INTO trips (trip_code, route_id, bus_id, departure_at, arrival_at, base_price, status) VALUES ($1,$2,$3,$4,$5,$6,'draft') RETURNING id`,
          [code, d.route_id, d.bus_id, d.departure_at, d.arrival_at, d.base_price],
          client
        )
      ).rows[0];
    } catch (e) {
      if (e.code === '23P01') { await client.query('ROLLBACK TO SAVEPOINT ins'); const err = new Error('conflict'); err.conflict = true; throw err; }
      throw e;
    }
    await writeStopsAndStaff(client, trip.id, d.stops, d.staff_ids);
    return trip.id;
  }).catch(async (e) => {
    if (e && e.conflict) return throwBusConflict(d.bus_id, d.departure_at, d.arrival_at, 0);
    throw e;
  });
}

async function updateTrip(id, d) {
  return db
    .withTransaction(async (client) => {
      const trip = await db.one(`SELECT * FROM trips WHERE id = $1 FOR UPDATE`, [id], client);
      if (!trip) throw E.notFound('Không tìm thấy chuyến');
      if (!['draft', 'active'].includes(trip.status)) throw E.unprocessable('TRIP_NOT_EDITABLE', 'Chuyến đã xuất bến, hoàn thành hoặc bị hủy nên không thể chỉnh sửa');
      const hasBookings = (await db.one(`SELECT count(*)::int AS n FROM bookings WHERE trip_id = $1 AND status IN ('pending','confirmed')`, [id], client)).n > 0;
      const next = { ...d };
      if (hasBookings) {
        // Đã có đơn: khóa tuyến, xe, giờ chạy, điểm đón/trả
        next.route_id = trip.route_id; next.bus_id = trip.bus_id; next.departure_at = trip.departure_at; next.arrival_at = trip.arrival_at;
      }
      await validateRefs(client, { ...next, stops: hasBookings ? [] : next.stops });
      if (!hasBookings && trip.status === 'active' && next.bus_id !== trip.bus_id) {
        throw E.unprocessable('TRIP_BUS_LOCKED', 'Chuyến đang mở bán, không thể đổi xe (đã sinh sơ đồ ghế). Hãy chuyển về bản nháp hoặc tạo chuyến mới.');
      }
<<<<<<< HEAD
=======
      if (!hasBookings) await assertBusFeasible(client, next, id);
>>>>>>> 440519b (Cap nhat source code moi)
      try {
        await client.query('SAVEPOINT upd');
        await db.query(
          `UPDATE trips SET route_id=$2, bus_id=$3, departure_at=$4, arrival_at=$5, base_price=$6 WHERE id=$1`,
          [id, next.route_id, next.bus_id, next.departure_at, next.arrival_at, next.base_price],
          client
        );
      } catch (e) {
        if (e.code === '23P01') { await client.query('ROLLBACK TO SAVEPOINT upd'); const err = new Error('conflict'); err.conflict = true; throw err; }
        throw e;
      }
      if (hasBookings) {
        await db.query(`DELETE FROM trip_staff WHERE trip_id = $1`, [id], client);
        const ok = await db.many(`SELECT id FROM users WHERE id = ANY($1) AND role='staff' AND status='active'`, [next.staff_ids], client);
        for (const u of ok) await db.query(`INSERT INTO trip_staff (trip_id, user_id) VALUES ($1,$2)`, [id, u.id], client);
      } else {
        await writeStopsAndStaff(client, id, next.stops, next.staff_ids);
      }
      return { id, locked: hasBookings };
    })
    .catch(async (e) => {
      if (e && e.conflict) return throwBusConflict(d.bus_id, d.departure_at, d.arrival_at, id);
      throw e;
    });
}

/* ----------------------------- Chuyển trạng thái ----------------------------- */

async function cancelPreview(id) {
  return db.one(
    `SELECT (SELECT count(*)::int FROM bookings WHERE trip_id = $1 AND status IN ('pending','confirmed')) AS bookings,
            (SELECT count(*)::int FROM booking_items bi JOIN bookings b ON b.id = bi.booking_id WHERE b.trip_id = $1 AND b.status IN ('pending','confirmed')) AS passengers,
            (SELECT count(*)::int FROM bookings WHERE trip_id = $1 AND status = 'confirmed') AS paid`,
    [id]
  );
}

async function changeStatus(id, to, { reason } = {}) {
  return db.withTransaction(async (client) => {
    const trip = await db.one(`SELECT id, status FROM trips WHERE id = $1 FOR UPDATE`, [id], client);
    if (!trip) throw E.notFound('Không tìm thấy chuyến');
    if (!(STATUS_FLOW[trip.status] || []).includes(to)) {
      throw E.unprocessable('INVALID_STATUS_TRANSITION', `Không thể chuyển chuyến từ "${trip.status}" sang "${to}"`);
    }
    if (to === 'active') {
      const detail = await base.getTripDetail(id, { includeDraft: true });
      const checks = await publishChecklist(detail);
      const failed = checks.filter((c) => !c.ok);
      if (failed.length) throw E.unprocessable('TRIP_NOT_READY', `Chưa thể mở bán: ${failed.map((c) => c.label).join('; ')}`, { checks });
      await db.query(`UPDATE trips SET status = 'active' WHERE id = $1`, [id], client);
      await base.generateTripSeats(client, id);
      return { id, status: 'active' };
    }
    if (to === 'cancelled') {
      await db.query(`UPDATE trips SET status = 'cancelled' WHERE id = $1`, [id], client);
      const n = await base.cancelBookingsOfTrip(client, id, reason || 'Chuyến bị hủy bởi nhà xe');
      return { id, status: 'cancelled', cancelled_bookings: n };
    }
    await db.query(`UPDATE trips SET status = $2 WHERE id = $1`, [id, to], client);
    return { id, status: to };
  });
}

module.exports = {
  STATUS_FLOW,
  listTrips,
  formOptions,
  routeDefaults,
  findBusConflicts,
<<<<<<< HEAD
=======
  busProblems,
  busOptions,
  MIN_REST_MINUTES,
>>>>>>> 440519b (Cap nhat source code moi)
  alternativeBuses,
  getForAdmin,
  publishChecklist,
  createTrip,
  updateTrip,
  cancelPreview,
  changeStatus,
  vnDateString,
};
