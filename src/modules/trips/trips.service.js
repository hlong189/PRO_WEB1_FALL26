'use strict';
const db = require('../../config/db');
const { E } = require('../../utils/errors');
const { vnDateString, vnDayRange, addDays, fmtDate } = require('../../utils/datetime');

/* ------------------------------------------------------------------ *
 * Dùng chung (hợp đồng CONTRACT mục 3)
 * ------------------------------------------------------------------ */

/** Chuyến còn nhận đặt vé: đang mở bán và chưa xuất bến. */
function isTripBookable(trip) {
  return !!trip && trip.status === 'active' && new Date(trip.departure_at).getTime() > Date.now();
}

/** Ghế còn bán được: trống, hoặc đang giữ nhưng đã hết hạn giữ. */
const AVAILABLE_SQL = `(ts.status = 'available' OR (ts.status = 'held' AND ts.held_until < now()))`;

/**
 * Chi tiết đầy đủ một chuyến: trip + route + stations + bus + stops theo stop_order.
 * Chuyến nháp chỉ trả khi includeDraft = true.
 */
async function getTripDetail(tripId, { includeDraft = false } = {}) {
  const id = Number(tripId);
  if (!Number.isInteger(id) || id <= 0) return null;
  const trip = await db.one(
    `SELECT t.id, t.trip_code, t.route_id, t.bus_id, t.departure_at, t.arrival_at, t.base_price, t.status, t.created_at,
            r.name AS route_name, r.estimated_duration_minutes, r.distance_km,
            os.id AS origin_station_id, os.name AS origin_name, os.address AS origin_address, os.province AS origin_province,
            ds.id AS destination_station_id, ds.name AS destination_name, ds.address AS destination_address, ds.province AS destination_province,
            b.license_plate, b.bus_name, b.operator, b.bus_type, b.amenities, b.status AS bus_status,
            (SELECT count(*)::int FROM seats s WHERE s.bus_id = b.id AND s.is_active) AS seat_count,
            (SELECT count(*)::int FROM trip_seats ts WHERE ts.trip_id = t.id AND ${AVAILABLE_SQL}) AS available_seats,
            (SELECT count(*)::int FROM trip_seats ts WHERE ts.trip_id = t.id) AS trip_seat_rows
       FROM trips t
       JOIN routes r ON r.id = t.route_id
       JOIN stations os ON os.id = r.origin_station_id
       JOIN stations ds ON ds.id = r.destination_station_id
       JOIN buses b ON b.id = t.bus_id
      WHERE t.id = $1`,
    [id]
  );
  if (!trip) return null;
  if (trip.status === 'draft' && !includeDraft) return null;
  trip.stops = await getTripStops(id);
  trip.duration_minutes = Math.round((new Date(trip.arrival_at) - new Date(trip.departure_at)) / 60000);
  return trip;
}

/** Các điểm của chuyến theo thứ tự (đón / dừng nghỉ / trả) kèm tên bến. */
async function getTripStops(tripId, client) {
  // BUG FIX: dùng manyOrNone (không ném lỗi khi chuyến chưa có điểm dừng)
  // và truyền client đúng cách qua đối số thứ nhất nếu có (transaction support)
  const query = {
    text: `SELECT ts.id, ts.trip_id, ts.stop_id, ts.stop_type, ts.stop_order, ts.scheduled_at, ts.rest_minutes,
            s.name AS stop_name, s.address AS stop_address, st.id AS station_id, st.name AS station_name, st.province
       FROM trip_stops ts
       JOIN stops s ON s.id = ts.stop_id
       JOIN stations st ON st.id = s.station_id
      WHERE ts.trip_id = $1
      ORDER BY ts.stop_order`,
    values: [tripId],
  };
  const conn = client || db;
  const rows = await conn.manyOrNone(query.text, query.values);
  return rows || [];
}

/* ------------------------------------------------------------------ *
 * Gợi ý địa điểm (autocomplete)
 * ------------------------------------------------------------------ */

/** Tỉnh/thành + bến xe khớp từ khóa (không phân biệt dấu). Bỏ qua trạm dừng nghỉ. */
async function suggestLocations(q, limit = 8) {
  const term = String(q || '').trim().slice(0, 60);
  const like = `%${term.replace(/[\\%_]/g, (c) => '\\' + c)}%`;
  const provinces = await db.many(
    `SELECT province AS name, count(*)::int AS station_count
       FROM stations
      WHERE is_active AND station_kind = 'station' AND ($1 = '' OR vn_unaccent(province) LIKE vn_unaccent($2))
      GROUP BY province
      ORDER BY (vn_unaccent(province) LIKE vn_unaccent($3)) DESC, count(*) DESC, province
      LIMIT 3`,
    [term, like, term.replace(/[\\%_]/g, '') + '%']
  );
  const stations = await db.many(
    `SELECT id, name, address, province
       FROM stations
      WHERE is_active AND station_kind = 'station'
        AND ($1 = '' OR vn_unaccent(name) LIKE vn_unaccent($2) OR vn_unaccent(province) LIKE vn_unaccent($2) OR vn_unaccent(address) LIKE vn_unaccent($2))
      ORDER BY (vn_unaccent(name) LIKE vn_unaccent($3)) DESC, name
      LIMIT $4`,
    [term, like, term.replace(/[\\%_]/g, '') + '%', limit]
  );
  const items = [
    ...provinces.map((p) => ({ type: 'province', ref: `p:${p.name}`, label: p.name, sub: 'Tất cả bến xe trong khu vực', station_count: p.station_count })),
    ...stations.map((s) => ({ type: 'station', ref: `s:${s.id}`, label: s.name, sub: `${s.address ? s.address + ', ' : ''}${s.province}`, province: s.province })),
  ];
  return items.slice(0, limit + 2);
}

/** Đọc "p:Tên tỉnh" / "s:12" → { kind, value } hoặc null. */
function parseRef(ref) {
  const m = /^([ps]):(.{1,150})$/.exec(String(ref || ''));
  if (!m) return null;
  if (m[1] === 's') {
    const n = Number(m[2]);
    return Number.isInteger(n) && n > 0 ? { kind: 'station', value: n } : null;
  }
  return { kind: 'province', value: m[2] };
}

/** Điều kiện SQL cho một đầu của tuyến. Trả { sql, params } với chỉ số tham số bắt đầu từ `start`. */
function locationCond(alias, ref, text, start) {
  const r = parseRef(ref);
  if (r && r.kind === 'station') return { sql: `${alias}.id = $${start}`, params: [r.value] };
  if (r && r.kind === 'province') return { sql: `${alias}.province = $${start}`, params: [r.value] };
  const t = String(text || '').trim();
  if (!t) return null;
  const like = `%${t.replace(/[\\%_]/g, (c) => '\\' + c)}%`;
  return { sql: `(vn_unaccent(${alias}.name) LIKE vn_unaccent($${start}) OR vn_unaccent(${alias}.province) LIKE vn_unaccent($${start}))`, params: [like] };
}

/**
 * Kiểm tra điểm đi/đến người dùng nhập có xác định được không (mockup 09: "Địa điểm cần được xác nhận").
 * @returns {Promise<{ok:boolean, field?:string}>}
 */
async function resolveLocation(ref, text) {
  const c = locationCond('st', ref, text, 1);
  if (!c) return { ok: false, empty: true };
  // BUG FIX: db.one ném NoDataFoundError khi không có row → phải dùng db.oneOrNone
  const row = await db.oneOrNone(`SELECT st.id FROM stations st WHERE st.is_active AND st.station_kind = 'station' AND ${c.sql} LIMIT 1`, c.params);
  return { ok: !!row, empty: false };
}

/* ------------------------------------------------------------------ *
 * Tìm chuyến
 * ------------------------------------------------------------------ */

const SLOTS = { '0-6': [0, 6], '6-12': [6, 12], '12-18': [12, 18], '18-24': [18, 24] };
const DURATION_BUCKETS = { lt3: [0, 180], '3-6': [180, 360], '6-9': [360, 540], gt9: [540, 100000] };
const SORTS = { recommended: 't.departure_at ASC, t.base_price ASC', earliest: 't.departure_at ASC', price_asc: 't.base_price ASC, t.departure_at ASC', price_desc: 't.base_price DESC, t.departure_at ASC', seats_desc: 'available_seats DESC, t.departure_at ASC' };

const SELECT_CARD = `
  t.id, t.trip_code, t.departure_at, t.arrival_at, t.base_price, t.status,
  r.id AS route_id, r.name AS route_name,
  os.name AS origin_name, os.province AS origin_province, ds.name AS destination_name, ds.province AS destination_province,
  b.operator, b.bus_name, b.bus_type, b.amenities, b.license_plate,
  (SELECT count(*)::int FROM trip_seats ts WHERE ts.trip_id = t.id AND ts.status <> 'unavailable') AS total_seats,
  (SELECT count(*)::int FROM trip_seats ts WHERE ts.trip_id = t.id AND ${AVAILABLE_SQL}) AS available_seats,
  (SELECT count(*)::int FROM trip_stops x WHERE x.trip_id = t.id AND x.stop_type = 'rest') AS rest_count,
  EXTRACT(EPOCH FROM (t.arrival_at - t.departure_at))::int / 60 AS duration_minutes`;

const FROM_CARD = `
  FROM trips t
  JOIN routes r ON r.id = t.route_id
  JOIN stations os ON os.id = r.origin_station_id
  JOIN stations ds ON ds.id = r.destination_station_id
  JOIN buses b ON b.id = t.bus_id`;

/** Chuẩn hóa tham số tìm kiếm từ query string. */
function normalizeSearch(q = {}) {
  const today = vnDateString();
  const requestedDate = q.departure_date || q.date;
  let date = /^\d{4}-\d{2}-\d{2}$/.test(requestedDate || '') ? requestedDate : today;
  // SSR search defaults old dates to today; API searches must preserve the requested day.
  if (!q.departure_date && date < today) date = today;
  const arr = (v) => (v === undefined || v === '' ? [] : Array.isArray(v) ? v : [v]);
  const int = (v) => (v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Math.max(0, Math.round(Number(v))) : null);
  const page = Math.max(1, parseInt(q.page, 10) || 1);
  return {
    from: String(q.from || '').trim().slice(0, 150),
    from_ref: String(q.from_ref || '').slice(0, 160),
    to: String(q.to || '').trim().slice(0, 150),
    to_ref: String(q.to_ref || '').slice(0, 160),
    date,
    passengers: Math.min(Math.max(parseInt(q.passengers, 10) || 1, 1), 5),
    price_min: int(q.price_min),
    price_max: int(q.price_max),
    slots: arr(q.slot).filter((s) => SLOTS[s]),
    operators: arr(q.operator).map(String).slice(0, 10),
    bus_types: arr(q.bus_type).filter((s) => ['seat', 'sleeper', 'limousine'].includes(s)),
    duration: DURATION_BUCKETS[q.duration] ? q.duration : '',
    sort: SORTS[q.sort_by] ? q.sort_by : SORTS[q.sort] ? q.sort : 'recommended',
    departure_station_id: Number.isInteger(Number(q.departure_station_id)) && Number(q.departure_station_id) > 0 ? Number(q.departure_station_id) : null,
    arrival_station_id: Number.isInteger(Number(q.arrival_station_id)) && Number(q.arrival_station_id) > 0 ? Number(q.arrival_station_id) : null,
    page,
    limit: Math.min(Math.max(parseInt(q.limit, 10) || 8, 1), 50),
  };
}

/** Điều kiện nền: chuyến mở bán, chưa xuất bến, đúng ngày + tuyến. */
function baseWhere(p, dayStart, dayEnd) {
  const params = [];
  const where = [`t.status = 'active'`, `t.departure_at > now()`, `b.status = 'active'`];
  params.push(dayStart, dayEnd);
  where.push(`t.departure_at >= $1`, `t.departure_at < $2`);
  if (p.departure_station_id && p.arrival_station_id) {
    params.push(p.departure_station_id, p.arrival_station_id);
    const fromIndex = params.length - 1;
    const toIndex = params.length;
    where.push(`((os.id = $${fromIndex} AND ds.id = $${toIndex}) OR EXISTS (
      SELECT 1 FROM trip_stops dep_ts
      JOIN stops dep_s ON dep_s.id = dep_ts.stop_id
      JOIN trip_stops arr_ts ON arr_ts.trip_id = dep_ts.trip_id
      JOIN stops arr_s ON arr_s.id = arr_ts.stop_id
      WHERE dep_ts.trip_id = t.id AND arr_ts.trip_id = t.id
        AND dep_s.station_id = $${fromIndex} AND arr_s.station_id = $${toIndex}
        AND dep_ts.stop_type = 'pickup' AND arr_ts.stop_type = 'dropoff'
        AND dep_ts.stop_order < arr_ts.stop_order
    ))`);
  } else {
    const from = locationCond('os', p.from_ref, p.from, params.length + 1);
    if (from) { where.push(from.sql); params.push(...from.params); }
    const to = locationCond('ds', p.to_ref, p.to, params.length + 1);
    if (to) { where.push(to.sql); params.push(...to.params); }
  }
  return { where, params };
}

async function searchTrips(rawQuery) {
  const p = normalizeSearch(rawQuery);
  const { start, end } = vnDayRange(p.date);
  const base = baseWhere(p, start, end);

  // BUG FIX: db.many ném lỗi khi không có chuyến nào → dùng db.manyOrNone
  const facetRows = await db.manyOrNone(
    `SELECT b.operator, t.base_price, b.bus_type ${FROM_CARD} WHERE ${base.where.join(' AND ')}`,
    base.params
  );
  const operators = {};
  facetRows.forEach((r) => { if (r.operator) operators[r.operator] = (operators[r.operator] || 0) + 1; });
  const prices = facetRows.map((r) => r.base_price);
  const facets = {
    operators: Object.keys(operators).sort().map((name) => ({ name, count: operators[name] })),
    price_min: prices.length ? Math.min(...prices) : 0,
    price_max: prices.length ? Math.max(...prices) : 0,
    total_unfiltered: facetRows.length,
  };

  // Áp bộ lọc
  const where = [...base.where];
  const params = [...base.params];
  const add = (sql, ...vals) => {
    let s = sql;
    vals.forEach((v) => { params.push(v); s = s.replace('?', `$${params.length}`); });
    where.push(s);
  };
  if (p.price_min !== null) add('t.base_price >= ?', p.price_min);
  if (p.price_max !== null) add('t.base_price <= ?', p.price_max);
  if (p.slots.length) {
    const parts = p.slots.map((s) => {
      params.push(SLOTS[s][0], SLOTS[s][1]);
      return `(EXTRACT(HOUR FROM t.departure_at AT TIME ZONE 'Asia/Ho_Chi_Minh') >= $${params.length - 1} AND EXTRACT(HOUR FROM t.departure_at AT TIME ZONE 'Asia/Ho_Chi_Minh') < $${params.length})`;
    });
    where.push(`(${parts.join(' OR ')})`);
  }
  if (p.operators.length) add('b.operator = ANY(?)', p.operators);
  if (p.bus_types.length) add('b.bus_type = ANY(?)', p.bus_types);
  if (p.duration) {
    const [lo, hi] = DURATION_BUCKETS[p.duration];
    params.push(lo, hi);
    where.push(`EXTRACT(EPOCH FROM (t.arrival_at - t.departure_at)) / 60 >= $${params.length - 1} AND EXTRACT(EPOCH FROM (t.arrival_at - t.departure_at)) / 60 < $${params.length}`);
  }

  const whereSql = where.join(' AND ');
  const total = (await db.one(`SELECT count(*)::int AS n ${FROM_CARD} WHERE ${whereSql}`, params)).n;
  const offset = (p.page - 1) * p.limit;
  // BUG FIX: db.many ném lỗi khi không có kết quả → dùng db.manyOrNone
  const items = await db.manyOrNone(
    `SELECT ${SELECT_CARD} ${FROM_CARD} WHERE ${whereSql} ORDER BY ${SORTS[p.sort]} LIMIT ${p.limit} OFFSET ${offset}`,
    params
  );
  items.forEach((t) => {
    t.can_book_count = t.available_seats >= p.passengers;
  });
  return { params: p, items, total, facets };
}

/** Thanh chọn ngày: 5 ngày quanh ngày đang xem, kèm giá thấp nhất mỗi ngày. */
async function dayStrip(p) {
  const today = vnDateString();
  let first = addDays(p.date, -2);
  if (first < today) first = today;
  const days = [];
  for (let i = 0; i < 5; i += 1) days.push(addDays(first, i));
  const { start } = vnDayRange(days[0]);
  const { end } = vnDayRange(days[days.length - 1]);
  const base = baseWhere(p, start, end);
  const rows = await db.many(
    `SELECT to_char(t.departure_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') AS day, min(t.base_price)::int AS min_price, count(*)::int AS trips
       ${FROM_CARD} WHERE ${base.where.join(' AND ')} GROUP BY 1`,
    base.params
  );
  const map = new Map(rows.map((r) => [r.day, r]));
  return days.map((d) => ({ date: d, min_price: map.get(d) ? map.get(d).min_price : null, trips: map.get(d) ? map.get(d).trips : 0, selected: d === p.date }));
}

/** Tuyến phổ biến cho trang tìm chuyến (nhóm theo cặp tỉnh, giá thấp nhất). */
async function popularRoutes(limit = 3) {
  const rows = await db.many(
    `SELECT os.id AS from_id, os.name AS from_station, os.province AS from_province, ds.id AS to_id, ds.name AS to_station, ds.province AS to_province,
            r.estimated_duration_minutes AS duration, min(t.base_price)::int AS min_price, count(t.id)::int AS trips
       FROM routes r
       JOIN stations os ON os.id = r.origin_station_id
       JOIN stations ds ON ds.id = r.destination_station_id
       LEFT JOIN trips t ON t.route_id = r.id AND t.status = 'active' AND t.departure_at > now()
      WHERE r.is_active
      GROUP BY r.id, os.id, ds.id
     HAVING count(t.id) > 0
      ORDER BY count(t.id) DESC, min(t.base_price)
      LIMIT $1`,
    [limit * 2]
  );
  // Chỉ lấy chiều đi "xuôi" (tránh hiển thị cả hai chiều của cùng cặp)
  const seen = new Set();
  const out = [];
  rows.forEach((r) => {
    const key = [r.from_id, r.to_id].sort().join('-');
    if (seen.has(key)) return;
    seen.add(key);
    out.push(r);
  });
  return out.slice(0, limit);
}

/* ------------------------------------------------------------------ *
 * Tích hợp với module bookings (TV4) – có phương án dự phòng khi chưa có
 * ------------------------------------------------------------------ */

function bookingsService() {
  try {
    return require('../bookings/bookings.service');
  } catch (e) {
    if (e.code !== 'MODULE_NOT_FOUND') throw e;
    return null;
  }
}

/** Sinh trip_seats cho chuyến (idempotent). Ưu tiên hàm của TV4. */
async function generateTripSeats(client, tripId) {
  const svc = bookingsService();
  if (svc && typeof svc.generateTripSeats === 'function') return svc.generateTripSeats(client, tripId);
  const r = await db.query(
    `INSERT INTO trip_seats (trip_id, seat_id, status)
     SELECT t.id, s.id, 'available' FROM trips t JOIN seats s ON s.bus_id = t.bus_id AND s.is_active
      WHERE t.id = $1
     ON CONFLICT (trip_id, seat_id) DO NOTHING`,
    [tripId],
    client
  );
  return r.rowCount;
}

/** Hủy các đơn của chuyến bị hủy. Ưu tiên hàm của TV4. */
async function cancelBookingsOfTrip(client, tripId, reason) {
  const svc = bookingsService();
  if (svc && typeof svc.cancelBookingsOfTrip === 'function') return svc.cancelBookingsOfTrip(client, tripId, reason);
  // Dự phòng tối thiểu: hủy đơn pending/confirmed, hoàn đủ, nhả ghế
  const bookings = await db.many(`SELECT id, total_amount, status FROM bookings WHERE trip_id = $1 AND status IN ('pending','confirmed') FOR UPDATE`, [tripId], client);
  for (const b of bookings) {
    const refund = b.status === 'confirmed' ? b.total_amount : 0;
    await db.query(`UPDATE bookings SET status='cancelled', cancelled_at=now(), cancel_reason=$2, refund_amount=$3 WHERE id=$1`, [b.id, String(reason || 'Chuyến bị hủy').slice(0, 255), refund], client);
    await db.query(`UPDATE payments SET status='refunded', refunded_amount=amount, refunded_at=now() WHERE booking_id=$1 AND status='success'`, [b.id], client);
    await db.query(`UPDATE tickets SET status='cancelled', cancelled_at=now() WHERE booking_item_id IN (SELECT id FROM booking_items WHERE booking_id=$1) AND status <> 'checked_in'`, [b.id], client);
  }
  await db.query(`UPDATE trip_seats SET status='unavailable', hold_token=NULL, held_until=NULL, booking_id=NULL, held_by_user_id=NULL WHERE trip_id=$1`, [tripId], client);
  return bookings.length;
}

module.exports = {
  AVAILABLE_SQL,
  SLOTS,
  DURATION_BUCKETS,
  SORTS,
  isTripBookable,
  getTripDetail,
  getTripStops,
  suggestLocations,
  parseRef,
  locationCond,
  resolveLocation,
  normalizeSearch,
  searchTrips,
  dayStrip,
  popularRoutes,
  generateTripSeats,
  cancelBookingsOfTrip,
  fmtDate,
  E,
};
