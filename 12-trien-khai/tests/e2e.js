/* Kiểm thử tích hợp module TV5 trên PostgreSQL thật + SMTP giả. Chạy: npm test */
process.env.NODE_ENV = 'test';
process.env.SMTP_HOST = '127.0.0.1';
process.env.SMTP_PORT = '2525';
require('dotenv').config();
const { execSync } = require('child_process');
const assert = require('node:assert/strict');
const { SMTPServer } = require('smtp-server');
const { simpleParser } = require('mailparser');

const mails = [];
let smtp;
function startSmtp() {
  return new Promise((resolve) => {
    smtp = new SMTPServer({
      authOptional: true, disabledCommands: ['STARTTLS', 'AUTH'],
      onData(stream, _s, cb) { simpleParser(stream).then((m) => { mails.push(m); cb(); }); },
    });
    smtp.listen(2525, '127.0.0.1', resolve);
  });
}
const stopSmtp = () => new Promise((r) => smtp.close(r));

const { createApp } = require('../src/app');
const { pool, query, withTransaction } = require('../src/config/db');
const tickets = require('../src/modules/tickets');
const ticketEmail = require('../src/modules/ticket-email');
const ticketQr = require('../src/modules/ticket-qr');
const catalogSvc = require('../src/modules/catalog');
const chatbot = require('../src/modules/chatbot');

class Client {
  constructor(base) { this.base = base; this.jar = {}; this.csrf = null; }
  async req(method, path, body, headers = {}) {
    const h = { Accept: 'application/json', ...headers };
    const cookie = Object.entries(this.jar).map(([k, v]) => `${k}=${v}`).join('; ');
    if (cookie) h.Cookie = cookie;
    if (body !== undefined) h['Content-Type'] = 'application/json';
    if (!['GET', 'HEAD'].includes(method) && this.csrf && !('X-CSRF-Token' in h)) h['X-CSRF-Token'] = this.csrf;
    const res = await fetch(this.base + path, { method, headers: h, redirect: 'manual',
      body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined });
    for (const c of res.headers.getSetCookie()) { const [kv] = c.split(';'); const i = kv.indexOf('='); this.jar[kv.slice(0, i)] = kv.slice(i + 1); }
    const type = res.headers.get('content-type') || '';
    let json = null; let text = null; let buf = null;
    if (type.includes('application/json')) json = await res.json();
    else if (type.includes('image/')) buf = Buffer.from(await res.arrayBuffer());
    else text = await res.text();
    return { status: res.status, json, text, buf, headers: res.headers };
  }
  async refreshCsrf() { const r = await this.req('GET', '/api/v1/csrf-token'); this.csrf = r.json.data.csrf_token; }
  async login(email) {
    await this.refreshCsrf();
    const r = await this.req('POST', '/api/v1/auth/login', { email, password: 'Password123' });
    assert.equal(r.status, 200, `login ${email} phải thành công`);
    await this.refreshCsrf();          // session đã regenerate -> lấy lại CSRF token
    return r;
  }
}

let pass = 0; let fail = 0; const failures = [];
async function test(id, name, fn) {
  try { await fn(); pass += 1; console.log(`  ✔ [${id}] ${name}`); }
  catch (e) { fail += 1; failures.push(`${id} ${name}: ${e.message}`); console.log(`  ✘ [${id}] ${name}\n      → ${e.message.split('\n')[0]}`); }
}
const show = (label, obj) => console.log(`      ↳ ${label}: ${typeof obj === 'string' ? obj : JSON.stringify(obj)}`);
const section = (t) => console.log(`\n=== ${t} ===`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Mô phỏng TV4: tạo đơn pending + thanh toán thành công trong 1 transaction rồi gọi phát hành vé (DATABASE 7.4) */
async function simulateBooking({ code, tripKey, seats, email = 'test@example.com', payFirst = true }) {
  const { rows: [trip] } = await query(`SELECT id, base_price FROM trips t WHERE id = (SELECT id FROM trips WHERE id = $1)`, [await tripId(tripKey)]);
  const { rows: [pk] } = await query(`SELECT id FROM trip_stops WHERE trip_id=$1 AND stop_type='pickup' AND stop_order=1`, [trip.id]);
  const { rows: [dr] } = await query(`SELECT id FROM trip_stops WHERE trip_id=$1 AND stop_type='dropoff' AND stop_order=1`, [trip.id]);
  const total = trip.base_price * seats.length;
  const bookingId = await withTransaction(async (c) => {
    const { rows: [b] } = await c.query(
      `INSERT INTO bookings (booking_code,trip_id,contact_name,contact_email,contact_phone,pickup_trip_stop_id,dropoff_trip_stop_id,total_amount,status,expires_at)
       VALUES ($1,$2,'Khach Test',$3,'0909090909',$4,$5,$6,'pending', now() + interval '10 minutes') RETURNING id`,
      [code, trip.id, email, pk.id, dr.id, total]);
    const { rows: ts } = await c.query(
      `UPDATE trip_seats SET status='held', hold_token=gen_random_uuid(), held_until=now()+interval '10 minutes', booking_id=$3
        WHERE trip_id=$1 AND seat_id IN (SELECT id FROM seats WHERE seat_number = ANY($2) AND bus_id = (SELECT bus_id FROM trips WHERE id=$1))
        AND status='available' RETURNING id`, [trip.id, seats, b.id]);
    assert.equal(ts.length, seats.length, 'ghế phải còn trống để giữ');
    for (const t of ts) await c.query(`INSERT INTO booking_items (booking_id,trip_seat_id,passenger_name,price) VALUES ($1,$2,$3,$4)`, [b.id, t.id, `Hanh khach ${t.id}`, trip.base_price]);
    await c.query(`INSERT INTO payments (booking_id,transaction_code,payment_method,amount,status) VALUES ($1,$2,'card',$3,'pending')`, [b.id, `TX-${code}`, total]);
    return b.id;
  });
  if (payFirst) await confirmPayment(bookingId);
  return bookingId;
}
async function confirmPayment(bookingId) {
  await withTransaction(async (c) => {
    await c.query(`UPDATE trip_seats SET status='booked', hold_token=NULL, held_until=NULL WHERE booking_id=$1 AND status='held'`, [bookingId]);
    await c.query(`UPDATE payments SET status='success', paid_at=now() WHERE booking_id=$1 AND status='pending'`, [bookingId]);
    await c.query(`UPDATE bookings SET status='confirmed' WHERE id=$1 AND status='pending'`, [bookingId]);
    await tickets.issueTicketsForBooking(c, bookingId);
  });
}
const tripIds = {};
async function tripId(key) {
  if (!tripIds[key]) {
    const map = { soon: [1, 'soon'], far: [1, 'far'], r1d1: [1, 'd1'], r2d1: [2, 'd1'], r3d1: [3, 'd1'], r4d1: [4, 'd1'], done1: [1, 'done1'], done2: [3, 'done2'] };
    const [route, kind] = map[key];
    const q = {
      soon: `SELECT t.id FROM trips t WHERE t.bus_id = (SELECT id FROM buses WHERE bus_name='Xe số 6') AND t.status='active'`,
      far: `SELECT t.id FROM trips t WHERE t.route_id=1 AND t.status='active' ORDER BY departure_at DESC LIMIT 1`,
      d1: `SELECT t.id FROM trips t WHERE t.route_id=${route} AND t.status='active' AND t.bus_id <> (SELECT id FROM buses WHERE bus_name='Xe số 6') ORDER BY departure_at LIMIT 1`,
      done1: `SELECT t.id FROM trips t WHERE t.route_id=1 AND t.status='completed'`,
      done2: `SELECT t.id FROM trips t WHERE t.route_id=3 AND t.status='completed'`,
    }[kind];
    tripIds[key] = (await query(q)).rows[0].id;
  }
  return tripIds[key];
}

(async () => {
  console.log('Nạp lại dữ liệu mẫu (npm run seed)...');
  execSync('node database/seeds/index.js', { stdio: 'ignore' });
  await startSmtp();
  const app = createApp();
  const server = await new Promise((r) => { const s = app.listen(0, () => r(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  console.log(`App: ${base} | SMTP giả: 127.0.0.1:2525 | DB: ${process.env.DB_NAME}`);

  const anon = new Client(base); await anon.refreshCsrf();
  const admin = new Client(base); await admin.login('admin@bus.test');
  const staff1 = new Client(base); await staff1.login('staff1@bus.test');
  const staff2 = new Client(base); await staff2.login('staff2@bus.test');
  const cust1 = new Client(base); await cust1.login('customer1@bus.test');
  const cust2 = new Client(base); await cust2.login('customer2@bus.test');

  // ------------------------------------------------------------------ A
  section('A. Phát hành vé điện tử, mã vé, email');
  let newBookingId;
  await test('A1', 'Không phát hành vé cho đơn chưa thanh toán (pending) -> 422 BOOKING_NOT_CONFIRMED', async () => {
    const id = await simulateBooking({ code: 'NEWT2STX', tripKey: 'r4d1', seats: ['A01', 'A02'], email: 'newbie@example.com', payFirst: false });
    newBookingId = id;
    await assert.rejects(() => withTransaction((c) => tickets.issueTicketsForBooking(c, id)), (e) => e.code === 'BOOKING_NOT_CONFIRMED' && e.status === 422);
    const { rows } = await query(`SELECT count(*)::int n FROM tickets tk JOIN booking_items bi ON bi.id=tk.booking_item_id WHERE bi.booking_id=$1`, [id]);
    assert.equal(rows[0].n, 0); show('số vé đã tạo cho đơn pending', rows[0].n);
  });
  await test('A2', 'Thanh toán thành công -> phát hành 2 vé, mã dạng <booking_code>-NN, duy nhất', async () => {
    await confirmPayment(newBookingId);
    const { rows } = await query(`SELECT ticket_code, status FROM tickets tk JOIN booking_items bi ON bi.id=tk.booking_item_id WHERE bi.booking_id=$1 ORDER BY 1`, [newBookingId]);
    assert.deepEqual(rows.map((r) => r.ticket_code), ['NEWT2STX-01', 'NEWT2STX-02']);
    assert.ok(rows.every((r) => r.status === 'valid')); show('vé', rows);
    const { rows: dup } = await query(`SELECT count(*)::int total, count(DISTINCT ticket_code)::int uniq FROM tickets`);
    assert.equal(dup[0].total, dup[0].uniq); show('tổng vé / mã duy nhất', dup[0]);
  });
  await test('A3', 'Phát hành lặp / đồng thời không tạo vé trùng (idempotent)', async () => {
    await Promise.all([0, 1, 2].map(() => withTransaction((c) => tickets.issueTicketsForBooking(c, newBookingId))));
    const { rows } = await query(`SELECT count(*)::int n FROM tickets tk JOIN booking_items bi ON bi.id=tk.booking_item_id WHERE bi.booking_id=$1`, [newBookingId]);
    assert.equal(rows[0].n, 2);
  });
  await test('A4', 'Email vé: gửi sau COMMIT, có 2 QR nhúng (cid), ghi email_logs = sent', async () => {
    mails.length = 0;
    const r = await ticketEmail.sendTicketsEmail(newBookingId);
    assert.ok(r.ok, r.error);
    await sleep(300);
    assert.equal(mails.length, 1);
    const m = mails[0];
    assert.equal(m.to.value[0].address, 'newbie@example.com');
    assert.match(m.subject, /NEWT2STX/);
    assert.equal(m.attachments.filter((a) => a.contentType === 'image/png').length, 2);
    assert.match(m.html, /NEWT2STX-01/); assert.ok(m.attachments.every((a) => a.related && a.contentId), 'QR phải là ảnh nhúng cid');
    assert.equal((m.html.match(/data:image\/png/g) || []).length, 2);
    const { rows } = await query(`SELECT status, email_type FROM email_logs WHERE booking_id=$1`, [newBookingId]);
    assert.equal(rows[0].status, 'sent');
    show('email', { to: m.to.text, subject: m.subject, qr_png: m.attachments.length });
  });

  // ------------------------------------------------------------------ B
  section('B. Mã QR có chữ ký');
  await test('B1', 'QR hợp lệ xác minh được; sửa mã vé hoặc chữ ký -> bị từ chối', async () => {
    const p = ticketQr.buildQrPayload('NEWT2STX-01'); show('payload', p);
    assert.equal(ticketQr.verifyQrPayload(p), 'NEWT2STX-01');
    assert.equal(ticketQr.verifyQrPayload(p.replace('NEWT2STX-01', 'NEWT2STX-02')), null);
    assert.equal(ticketQr.verifyQrPayload(p.slice(0, -1) + (p.endsWith('0') ? '1' : '0')), null);
    assert.equal(ticketQr.verifyQrPayload('khong-co-chu-ky'), null);
  });
  await test('B2', 'GET /tickets/:code/qr trả ảnh PNG cho chủ đơn (guest sau khi tra cứu)', async () => {
    const guest = new Client(base); await guest.refreshCsrf();
    const before = await guest.req('GET', '/api/v1/tickets/NEWT2STX-01/qr');
    assert.equal(before.status, 404); show('chưa tra cứu', before.status);
    const bad = await guest.req('POST', '/api/v1/bookings/lookup', { booking_code: 'NEWT2STX', contact: 'sai@example.com' });
    assert.equal(bad.status, 404); assert.equal(bad.json.code, 'BOOKING_NOT_FOUND'); show('tra cứu sai email', bad.json);
    const good = await guest.req('POST', '/api/v1/bookings/lookup', { booking_code: 'newt2stx', contact: 'NEWBIE@example.com' });
    assert.equal(good.status, 200);
    const r = await guest.req('GET', '/api/v1/tickets/NEWT2STX-01/qr');
    assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'image/png');
    assert.equal(r.buf.subarray(1, 4).toString(), 'PNG'); show('PNG bytes', r.buf.length);
    const list = await guest.req('GET', '/api/v1/bookings/NEWT2STX/tickets');
    assert.equal(list.status, 200); assert.equal(list.json.data.items.length, 2);
    show('vé đầu', list.json.data.items[0]);
  });

  // ------------------------------------------------------------------ C
  section('C. Phân quyền "chủ đơn" cho vé');
  await test('C1', 'Người lạ / khách khác nhìn đơn của người khác -> 404 (không lộ tồn tại)', async () => {
    const r1 = await anon.req('GET', '/api/v1/bookings/K7M2QX9P/tickets');
    const r2 = await cust2.req('GET', '/api/v1/bookings/K7M2QX9P/tickets');
    const r3 = await anon.req('GET', '/api/v1/bookings/ZZZZZZZZ/tickets');
    assert.deepEqual([r1.status, r2.status, r3.status], [404, 404, 404]);
    assert.equal((await cust2.req('GET', '/api/v1/tickets/K7M2QX9P-01')).status, 404);
    show('anon / customer khác / mã không tồn tại', [r1.status, r2.status, r3.status]);
  });
  await test('C2', 'Customer chủ đơn xem được vé; admin xem được; đơn pending -> 422', async () => {
    const own = await cust1.req('GET', '/api/v1/bookings/K7M2QX9P/tickets');
    assert.equal(own.status, 200); assert.equal(own.json.data.items.length, 2);
    assert.equal((await admin.req('GET', '/api/v1/tickets/K7M2QX9P-01')).status, 200);
    const pend = await cust2.req('GET', '/api/v1/bookings/PQ3RV6ZD/tickets');
    assert.equal(pend.status, 422); assert.equal(pend.json.code, 'BOOKING_NOT_CONFIRMED'); show('đơn pending', pend.json);
  });
  await test('C3', 'Gửi lại email vé: tối đa 3 lần/giờ/đơn, lần 4 -> 429 + Retry-After', async () => {
    mails.length = 0; const codes = [];
    for (let i = 0; i < 4; i++) { const r = await cust1.req('POST', '/api/v1/bookings/K7M2QX9P/resend-tickets'); codes.push(r.status); if (i === 3) { assert.ok(r.headers.get('retry-after')); assert.equal(r.json.code, 'RATE_LIMITED'); } }
    assert.deepEqual(codes, [200, 200, 200, 429]); show('mã trả về', codes);
    await sleep(300); assert.equal(mails.length, 3);
  });
  await test('C4', 'SMTP sập: resend trả lỗi gọn, ghi email_logs = failed, dữ liệu vé không bị ảnh hưởng', async () => {
    await stopSmtp();
    const r = await cust1.req('POST', '/api/v1/bookings/TD8WK4HN/resend-tickets');
    assert.equal(r.status, 500); assert.equal(r.json.code, 'INTERNAL_ERROR'); show('response', r.json);
    const { rows } = await query(`SELECT status, left(error_message,60) AS err FROM email_logs WHERE status='failed' ORDER BY id DESC LIMIT 1`);
    assert.equal(rows[0].status, 'failed'); show('email_logs', rows[0]);
    await startSmtp();
  });

  // ------------------------------------------------------------------ D
  section('D. Check-in / soát vé');
  const soon = await tripId('soon');
  const ci = (client, body) => client.req('POST', '/api/v1/check-ins', body);
  await test('D1', 'Chưa đăng nhập -> 401; customer -> 403; không có CSRF token -> 403', async () => {
    assert.equal((await ci(anon, { trip_id: soon, ticket_code: 'K7M2QX9P-01' })).status, 401);
    assert.equal((await ci(cust1, { trip_id: soon, ticket_code: 'K7M2QX9P-01' })).status, 403);
    const noCsrf = await staff1.req('POST', '/api/v1/check-ins', { trip_id: soon, ticket_code: 'K7M2QX9P-01' }, { 'X-CSRF-Token': 'sai' });
    assert.equal(noCsrf.status, 403); show('CSRF sai', noCsrf.json);
  });
  await test('D2', 'Staff KHÔNG được phân công chuyến -> 403', async () => {
    const r = await ci(staff2, { trip_id: soon, ticket_code: 'K7M2QX9P-01' });
    assert.equal(r.status, 403); show('response', r.json);
    assert.equal((await staff2.req('GET', `/api/v1/staff/trips/${soon}/passengers`)).status, 403);
  });
  await test('D3', 'Dữ liệu sai: định dạng mã vé, thiếu mã, gửi cả hai -> 400', async () => {
    const a = await ci(staff1, { trip_id: soon, ticket_code: 'abc' });
    const b = await ci(staff1, { trip_id: soon });
    const c = await ci(staff1, { trip_id: soon, ticket_code: 'K7M2QX9P-01', qr_payload: 'x' });
    assert.deepEqual([a.status, b.status, c.status], [400, 400, 400]); show('errors', a.json.errors);
  });
  await test('D4', 'QR giả mạo -> 422 QR_INVALID; vé không tồn tại -> 404', async () => {
    const forged = await ci(staff1, { trip_id: soon, qr_payload: 'K7M2QX9P-01.deadbeef00' });
    assert.equal(forged.status, 422); assert.equal(forged.json.code, 'QR_INVALID');
    assert.equal((await ci(staff1, { trip_id: soon, ticket_code: 'ZZZZZZZ2-01' })).status, 404);
  });
  await test('D5', 'Vé thuộc chuyến khác -> 422 TICKET_WRONG_TRIP', async () => {
    const r = await ci(staff1, { trip_id: soon, ticket_code: 'TD8WK4HN-01' });
    assert.equal(r.status, 422); assert.equal(r.json.code, 'TICKET_WRONG_TRIP'); show('response', r.json);
  });
  await test('D6', 'Chưa tới khung giờ check-in (chuyến ngày mai) -> 422 CHECKIN_NOT_OPEN', async () => {
    const r1d1 = await tripId('r1d1');
    const r = await ci(staff1, { trip_id: r1d1, ticket_code: 'TD8WK4HN-01' });
    assert.equal(r.status, 422); assert.equal(r.json.code, 'CHECKIN_NOT_OPEN'); show('response', r.json.message);
  });
  await test('D7', 'Chuyến đã hoàn thành -> 422 CHECKIN_NOT_OPEN', async () => {
    const r = await ci(staff1, { trip_id: await tripId('done1'), ticket_code: 'GL7DB2KT-02' });
    assert.equal(r.status, 422); assert.equal(r.json.code, 'CHECKIN_NOT_OPEN');
  });
  await test('D8', 'Vé đã hủy -> 422 TICKET_CANCELLED', async () => {
    const r = await ci(staff1, { trip_id: soon, ticket_code: 'ZC9JL5FA-01' });
    assert.equal(r.status, 422); assert.equal(r.json.code, 'TICKET_CANCELLED');
  });
  await test('D9', 'Check-in thành công bằng mã vé -> 201, ghi bảng check_ins', async () => {
    const r = await ci(staff1, { trip_id: soon, ticket_code: 'k7m2qx9p-01' });
    assert.equal(r.status, 201); show('response', r.json.data);
    const { rows } = await query(`SELECT tk.status, ci.staff_id FROM tickets tk JOIN check_ins ci ON ci.ticket_id=tk.id WHERE tk.ticket_code='K7M2QX9P-01'`);
    assert.equal(rows[0].status, 'checked_in'); assert.equal(rows[0].staff_id, (await query(`SELECT id FROM users WHERE email='staff1@bus.test'`)).rows[0].id);
  });
  await test('D10', 'Check-in lần hai cùng vé -> 409 TICKET_ALREADY_CHECKED_IN', async () => {
    const r = await ci(staff1, { trip_id: soon, ticket_code: 'K7M2QX9P-01' });
    assert.equal(r.status, 409); assert.equal(r.json.code, 'TICKET_ALREADY_CHECKED_IN'); show('response', r.json);
  });
  await test('D11', 'Check-in bằng QR hợp lệ (admin được check-in mọi chuyến) -> 201', async () => {
    const r = await ci(admin, { trip_id: soon, qr_payload: ticketQr.buildQrPayload('HX4T8NWB-01') });
    assert.equal(r.status, 201); show('response', r.json.data);
  });
  await test('D12', 'Hai nhân viên quét CÙNG một vé cùng lúc: đúng 1 thành công, 1 bị 409; DB chỉ 1 bản ghi', async () => {
    const [a, b] = await Promise.all([ci(staff1, { trip_id: soon, ticket_code: 'K7M2QX9P-02' }), ci(admin, { trip_id: soon, ticket_code: 'K7M2QX9P-02' })]);
    assert.deepEqual([a.status, b.status].sort(), [201, 409]); show('mã trả về', [a.status, b.status]);
    const { rows } = await query(`SELECT count(*)::int n FROM check_ins ci JOIN tickets tk ON tk.id=ci.ticket_id WHERE tk.ticket_code='K7M2QX9P-02'`);
    assert.equal(rows[0].n, 1);
  });
  await test('D13', 'Danh sách hành khách chuyến soon: có tổng/đã check-in/còn lại, không lộ SĐT/email', async () => {
    const r = await staff1.req('GET', `/api/v1/staff/trips/${soon}/passengers`);
    assert.equal(r.status, 200); show('summary', r.json.data.summary); show('hành khách đầu', r.json.data.items[0]);
    assert.equal(r.json.data.summary.total, r.json.data.items.length);
    assert.equal(r.json.data.summary.checked_in, 3);
    assert.ok(!JSON.stringify(r.json).match(/phone|email|0911111111/i));
    assert.ok(!r.json.data.items.some((i) => i.ticket_status === 'cancelled'));
  });
  await test('D14', 'Danh sách lượt check-in của chuyến + chi tiết 1 lượt', async () => {
    const r = await staff1.req('GET', `/api/v1/staff/trips/${soon}/check-ins`);
    assert.equal(r.status, 200); assert.equal(r.json.data.items.length, 3);
    const d = await staff1.req('GET', `/api/v1/check-ins/${r.json.data.items[0].id}`);
    assert.equal(d.status, 200); assert.equal((await staff2.req('GET', `/api/v1/check-ins/${r.json.data.items[0].id}`)).status, 403);
  });

  // ------------------------------------------------------------------ E
  section('E. Quản lý đặt chỗ (Admin)');
  await test('E1', 'Chỉ admin: staff/customer -> 403; danh sách có phân trang + lọc', async () => {
    assert.equal((await staff1.req('GET', '/api/v1/admin/bookings')).status, 403);
    assert.equal((await cust1.req('GET', '/api/v1/admin/bookings')).status, 403);
    const all = await admin.req('GET', '/api/v1/admin/bookings?limit=5');
    assert.equal(all.status, 200); assert.equal(all.json.data.items.length, 5); show('pagination', all.json.data.pagination);
    const q = await admin.req('GET', '/api/v1/admin/bookings?q=customer1@bus.test');
    assert.ok(q.json.data.items.length >= 2 && q.json.data.items.every((b) => b.contact_email === 'customer1@bus.test'));
    const pend = await admin.req('GET', '/api/v1/admin/bookings?status=pending');
    assert.ok(pend.json.data.items.every((b) => b.status === 'pending'));
    const inj = await admin.req('GET', `/api/v1/admin/bookings?q=${encodeURIComponent("'; DROP TABLE bookings;--")}`);
    assert.equal(inj.status, 200); assert.equal(inj.json.data.items.length, 0);
    assert.equal((await admin.req('GET', '/api/v1/admin/bookings?sort_by=id;drop')).status, 400);
  });
  await test('E2', 'Chi tiết đơn: hành khách, vé, thanh toán; mã sai định dạng -> 400, không tồn tại -> 404', async () => {
    const r = await admin.req('GET', '/api/v1/admin/bookings/K7M2QX9P');
    assert.equal(r.status, 200); assert.equal(r.json.data.passengers.length, 2); assert.equal(r.json.data.payments[0].status, 'success');
    assert.equal((await admin.req('GET', '/api/v1/admin/bookings/ABC')).status, 400);
    assert.equal((await admin.req('GET', '/api/v1/admin/bookings/ZZZZZZZ2')).status, 404);
  });
  await test('E3', 'Hủy đơn đã xác nhận: hoàn tiền theo cancellation_rules, trả ghế, vé -> cancelled', async () => {
    const { rows: [t] } = await query(`SELECT departure_at FROM trips WHERE id=$1`, [await tripId('r4d1')]);
    const hours = (new Date(t.departure_at) - Date.now()) / 3600000;
    const expected = hours >= 24 ? 100 : hours >= 6 ? 50 : 0;
    const r = await admin.req('PATCH', '/api/v1/admin/bookings/NEWT2STX/cancel', { reason: 'Khách đổi kế hoạch' });
    assert.equal(r.status, 200); show(`còn ${hours.toFixed(1)} giờ -> response`, r.json.data);
    assert.equal(r.json.data.refund_percent, expected);
    assert.equal(r.json.data.refund_amount, Math.floor((await query(`SELECT total_amount FROM bookings WHERE booking_code='NEWT2STX'`)).rows[0].total_amount * expected / 100));
    const { rows: seats } = await query(`SELECT status, booking_id FROM trip_seats WHERE trip_id=$1 AND seat_id IN (SELECT id FROM seats WHERE seat_number IN ('A01','A02'))`, [await tripId('r4d1')]);
    assert.ok(seats.every((s) => s.status === 'available' && s.booking_id === null));
    const { rows: tk } = await query(`SELECT status FROM tickets WHERE ticket_code LIKE 'NEWT2STX-%'`);
    assert.ok(tk.every((x) => x.status === 'cancelled'));
    const { rows: [p] } = await query(`SELECT status, refunded_amount FROM payments WHERE transaction_code='TX-NEWT2STX'`);
    show('payment', p); assert.equal(p.status, expected > 0 ? 'refunded' : 'success');
  });
  await test('E4', 'Hủy lần hai -> 422 CANCEL_NOT_ALLOWED; đơn có vé đã check-in -> 422', async () => {
    const again = await admin.req('PATCH', '/api/v1/admin/bookings/NEWT2STX/cancel', {});
    assert.equal(again.status, 422); assert.equal(again.json.code, 'CANCEL_NOT_ALLOWED');
    const used = await admin.req('PATCH', '/api/v1/admin/bookings/K7M2QX9P/cancel', {});
    assert.equal(used.status, 422); show('đơn đã check-in', used.json.message);
    assert.equal((await admin.req('PATCH', '/api/v1/admin/bookings/VS5PH9JE/cancel', {})).status, 422);   // chuyến đã hoàn thành
    assert.equal((await admin.req('PATCH', '/api/v1/admin/bookings/TD8WK4HN/cancel', { refund_percent: 150 })).status, 400);
  });
  await test('E5', 'Hủy đơn pending: ghế được giải phóng, payment pending -> failed', async () => {
    const r = await admin.req('PATCH', '/api/v1/admin/bookings/PQ3RV6ZD/cancel', {});
    assert.equal(r.status, 200); assert.equal(r.json.data.refund_amount, 0);
    const { rows } = await query(`SELECT ts.status FROM trip_seats ts JOIN seats s ON s.id=ts.seat_id WHERE ts.trip_id=$1 AND s.seat_number='A04'`, [soon]);
    assert.equal(rows[0].status, 'available');
    assert.equal((await query(`SELECT status FROM payments WHERE transaction_code='TX-PQ3RV6ZD'`)).rows[0].status, 'failed');
  });

  // ------------------------------------------------------------------ F
  section('F. Dashboard & thống kê');
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const from = new Date(Date.now() + 7 * 3600e3 - 29 * 86400e3).toISOString().slice(0, 10);
  const rep = (p) => admin.req('GET', `/api/v1/admin/reports/${p}`);
  await test('F1', 'Phân quyền báo cáo: chỉ admin; tham số sai -> 400', async () => {
    assert.equal((await staff1.req('GET', '/api/v1/admin/reports/overview')).status, 403);
    assert.equal((await anon.req('GET', '/api/v1/admin/reports/overview')).status, 401);
    assert.equal((await rep('overview?from=2026-12-31&to=2026-01-01')).status, 400);
    assert.equal((await rep('overview?from=2020-01-01&to=2026-01-01')).status, 400);
    assert.equal((await rep('revenue?group_by=hour')).status, 400);
    assert.equal((await rep('overview?from=2026-02-30')).status, 400);
  });
  await test('F2', 'Doanh thu thực = tổng (amount − refunded) của payment success/refunded; khớp SQL độc lập', async () => {
    const r = await rep(`overview?from=${from}&to=${today}`); assert.equal(r.status, 200);
    const o = r.json.data; show('overview', o);
    const { rows: [x] } = await query(`SELECT COALESCE(SUM(amount),0)::float8 g, COALESCE(SUM(refunded_amount),0)::float8 f FROM payments
      WHERE status IN ('success','refunded') AND paid_at >= now() - interval '31 days'`);
    assert.equal(o.revenue.gross, x.g); assert.equal(o.revenue.refunded, x.f);
    assert.equal(o.revenue.net, x.g - x.f);
    const { rows: [np] } = await query(`SELECT count(*)::int n FROM payments WHERE status IN ('pending','failed')`);
    assert.ok(np.n >= 1); show('payment pending/failed (không tính vào doanh thu)', np.n);
    assert.equal(o.revenue.payments, (await query(`SELECT count(*)::int n FROM payments WHERE status IN ('success','refunded') AND paid_at >= now() - interval '31 days'`)).rows[0].n);
  });
  await test('F3', 'Hủy vé có hoàn tiền: phần hoàn bị trừ khỏi doanh thu (CJ9TQ5XL hoàn 50%)', async () => {
    const r = await rep(`revenue?from=${from}&to=${today}`);
    const { rows: [b] } = await query(`SELECT total_amount, refund_amount FROM bookings WHERE booking_code='CJ9TQ5XL'`);
    assert.equal(b.refund_amount, b.total_amount / 2); assert.ok(r.json.data.totals.refunded >= b.refund_amount);
    show('đơn CJ9TQ5XL', b); show('totals', r.json.data.totals);
  });
  await test('F4', 'Chuỗi doanh thu theo ngày điền đủ 30 ngày (kể cả ngày 0 đồng); tổng chuỗi = tổng', async () => {
    const r = await rep(`revenue?from=${from}&to=${today}&group_by=day`); const d = r.json.data;
    assert.equal(d.series.length, 30); const sum = d.series.reduce((s, x) => s + x.net, 0);
    assert.equal(sum, d.totals.net); show('3 ngày đầu', d.series.slice(0, 3)); show('theo tuyến', d.by_route.slice(0, 2));
  });
  await test('F5', 'Thống kê theo tuần / tháng / năm đều chạy và cùng tổng', async () => {
    const t = {};
    for (const g of ['day', 'week', 'month', 'year']) {
      const r = await rep(`revenue?from=${from}&to=${today}&group_by=${g}`); assert.equal(r.status, 200);
      t[g] = r.json.data.series.reduce((s, x) => s + x.net, 0);
      if (g === 'month' || g === 'year') show(g, r.json.data.series.map((s) => `${s.period}: ${s.net}`));
    }
    assert.ok(new Set(Object.values(t)).size === 1);
  });
  await test('F6', 'Vé đã bán / còn trống: vé hủy không tính là đã bán', async () => {
    const o = (await rep(`overview?from=${from}&to=${today}`)).json.data;
    const { rows: [x] } = await query(`SELECT count(*) FILTER (WHERE status IN ('valid','checked_in'))::int sold, count(*) FILTER (WHERE status='cancelled')::int canc FROM tickets WHERE issued_at >= now() - interval '31 days'`);
    assert.equal(o.tickets.sold, x.sold); assert.equal(o.tickets.cancelled, x.canc); show('tickets', o.tickets);
  });
  await test('F7', 'Tỷ lệ lấp đầy = ghế booked / ghế bán được; KHÔNG tính ghế đang giữ & ghế bị khóa', async () => {
    const s = (await rep(`seats?from=${from}&to=${today + ''}`)).json.data;
    const to60 = new Date(Date.now() + 7 * 3600e3 + 20 * 86400e3).toISOString().slice(0, 10);
    const w = (await rep(`seats?from=${from}&to=${to60}`)).json.data; show('totals (30 ngày qua + 20 ngày tới)', w.totals);
    const { rows: [x] } = await query(`SELECT count(*) FILTER (WHERE ts.status<>'unavailable')::int sellable, count(*) FILTER (WHERE ts.status='booked')::int booked,
        count(*) FILTER (WHERE ts.status='unavailable')::int blocked FROM trip_seats ts JOIN trips t ON t.id=ts.trip_id
        WHERE t.status IN ('active','departed','completed') AND t.departure_at >= (now() - interval '31 days') AND t.departure_at < now() + interval '21 days'`);
    assert.ok(w.totals.blocked_seats >= 1 && w.totals.blocked_seats <= x.blocked);
    assert.equal(w.totals.fill_rate_percent, Math.round((w.totals.booked_seats / w.totals.sellable_seats) * 1000) / 10);
    assert.ok(w.totals.sellable_seats <= x.sellable);   // mẫu số loại ghế khóa
    // chuyến "soon": A12 bị khóa => 11 ghế bán được; A04 đã hủy; booked = A01,A02,A03 = 3
    const t = (await rep(`trips?from=${from}&to=${today}&limit=100`)).json.data;
    const soonRow = (await rep(`trips?from=${today}&to=${today}&limit=100`)).json.data.items.find((i) => i.trip_id === soon);
    assert.equal(soonRow.sellable_seats, 11); assert.equal(soonRow.booked_seats, 3);
    assert.equal(soonRow.fill_rate_percent, 27.3); show('chuyến soon (11 ghế bán được, 3 booked)', soonRow);
    assert.ok(t.pagination.total >= 2);
  });
  await test('F8', 'Ghế đang giữ (held) không được tính là đã bán và không làm tăng tỷ lệ lấp đầy', async () => {
    const q = `seats?from=${today}&to=${new Date(Date.now() + 7 * 3600e3 + 5 * 86400e3).toISOString().slice(0, 10)}&route_id=4`;
    const before = (await rep(q)).json.data.totals;
    await simulateBooking({ code: 'HOLD2ABC', tripKey: 'r4d1', seats: ['A09', 'A10'], payFirst: false });
    const after = (await rep(q)).json.data.totals;
    show('trước', before); show('sau khi giữ 2 ghế', after);
    assert.equal(after.booked_seats, before.booked_seats);
    assert.equal(after.held_seats, before.held_seats + 2);
    assert.equal(after.fill_rate_percent, before.fill_rate_percent);
    assert.equal(after.sellable_seats, before.sellable_seats);
    assert.equal(after.available_for_sale, before.available_for_sale - 2);
  });
  await test('F9', 'Báo cáo theo đơn đặt vé và theo tuyến', async () => {
    const b = await rep(`bookings?from=${from}&to=${today}&group_by=week`); assert.equal(b.status, 200); show('by_status', b.json.data.by_status);
    const one = await rep(`seats?from=${from}&to=${today}&route_id=1`); assert.equal(one.status, 200);
    assert.ok(one.json.data.by_route.every((r) => r.route_id === 1));
  });

  // ------------------------------------------------------------------ G
  section('G. Chatbot (chỉ đọc, dựa trên dữ liệu thật)');
  const chat = new Client(base); await chat.refreshCsrf();
  const say = async (client, message, conversation_id) => (await client.req('POST', '/api/v1/chatbot/messages', { message, ...(conversation_id ? { conversation_id } : {}) }));
  let convId;
  await test('G1', 'Chào hỏi + hướng dẫn chức năng', async () => {
    const r = await say(chat, 'Xin chào'); assert.equal(r.status, 200); assert.equal(r.json.data.intent, 'greeting'); convId = r.json.data.conversation_id;
  });
  await test('G2', 'Tìm chuyến "TP.HCM đi Đà Lạt ngày mai" -> trả đúng chuyến/giá/ghế từ DB', async () => {
    const r = await say(chat, 'Chuyến TP.HCM đi Đà Lạt ngày mai còn vé không?', convId);
    assert.equal(r.json.data.intent, 'trip_search'); show('reply', r.json.data.reply);
    const { rows } = await query(`SELECT t.id, t.base_price FROM trips t WHERE t.route_id=1 AND t.status='active'`);
    for (const t of r.json.data.trips) { const db = rows.find((x) => x.id === t.trip_id); assert.ok(db, 'chuyến phải tồn tại'); assert.equal(db.base_price, t.price); }
    show('suggestions', r.json.data.suggestions);
  });
  await test('G3', 'Không có chuyến -> nói rõ không có, không bịa', async () => {
    const r = await say(chat, 'Có xe từ Cần Thơ đến Nha Trang ngày mai không?');
    assert.equal(r.json.data.intent, 'trip_none'); assert.deepEqual(r.json.data.trips, []); show('reply', r.json.data.reply);
    const far = await say(chat, 'xe từ HCM đi Đà Lạt 01/01/2020');
    assert.ok(['trip_past_date', 'trip_none'].includes(far.json.data.intent) || far.json.data.reply.length > 0);
  });
  await test('G4', 'Thiếu ngày / địa danh không có trong hệ thống -> hỏi lại hoặc nói chưa có thông tin', async () => {
    const a = await say(chat, 'Chuyến từ Hồ Chí Minh đi Đà Lạt'); assert.equal(a.json.data.intent, 'trip_need_date'); show('thiếu ngày', a.json.data.reply);
    const b = await say(chat, 'Xe đi Hà Nội ngày mai giá bao nhiêu'); assert.equal(b.json.data.intent, 'fallback');
    assert.ok(!/\d{3}\.?\d{3}/.test(b.json.data.reply)); show('Hà Nội (không có bến)', b.json.data.reply.slice(0, 90) + '...');
  });
  await test('G5', 'Tra cứu vé: thiếu liên hệ -> hỏi thêm; sai liên hệ và mã không tồn tại -> cùng một câu trả lời', async () => {
    const need = await say(chat, 'Tra cứu vé K7M2QX9P'); assert.equal(need.json.data.intent, 'lookup_need_contact');
    const wrong = await say(chat, 'Tra cứu vé K7M2QX9P email hacker@example.com');
    const none = await say(chat, 'Tra cứu vé ZZZZZZZ2 email hacker@example.com');
    assert.equal(wrong.json.data.reply, none.json.data.reply); assert.equal(wrong.json.data.intent, 'lookup_not_found'); show('câu trả lời chung', wrong.json.data.reply);
  });
  await test('G6', 'Tra cứu đúng mã + email -> trả trạng thái đơn và vé; không lộ SĐT/thanh toán', async () => {
    const r = await say(chat, 'Cho mình tra cứu vé K7M2QX9P, email customer1@bus.test', convId);
    assert.equal(r.json.data.intent, 'lookup'); show('reply', r.json.data.reply);
    assert.match(r.json.data.reply, /K7M2QX9P-01 \(đã check-in\)/); assert.ok(!/0911111111|TX-/.test(JSON.stringify(r.json)));
    const byPhone = await say(chat, 'kiểm tra đơn TD8WK4HN sđt 0911111111'); assert.equal(byPhone.json.data.intent, 'lookup');
  });
  await test('G7', 'Chính sách hủy lấy từ bảng cancellation_rules: đổi dữ liệu -> câu trả lời đổi theo', async () => {
    const a = await say(chat, 'Hủy vé thì hoàn tiền thế nào?'); show('trước', a.json.data.reply); assert.match(a.json.data.reply, /hoàn 100%/);
    await query(`UPDATE cancellation_rules SET refund_percent = 90 WHERE min_hours_before_departure = 24`);
    const b = await say(chat, 'Hủy vé thì hoàn tiền thế nào?'); show('sau khi admin sửa 100% -> 90%', b.json.data.reply);
    assert.match(b.json.data.reply, /hoàn 90%/); assert.ok(!/hoàn 100%/.test(b.json.data.reply));
    await query(`UPDATE cancellation_rules SET refund_percent = 100 WHERE min_hours_before_departure = 24`);
  });
  await test('G8', 'FAQ: trả lời đúng câu trả lời lưu trong DB', async () => {
    const r = await say(chat, 'Giữ chỗ được bao lâu vậy?'); assert.equal(r.json.data.intent, 'faq'); show('reply', r.json.data.reply);
    assert.equal(r.json.data.reply, (await query(`SELECT answer FROM faqs WHERE question LIKE 'Giữ chỗ%'`)).rows[0].answer);
  });
  await test('G9', 'Giới hạn: rỗng / > 500 ký tự -> 400; dùng conversation_id của người khác -> 404', async () => {
    assert.equal((await say(chat, 'a'.repeat(501))).status, 400);
    assert.equal((await say(chat, '   ')).status, 400);
    const other = new Client(base); await other.refreshCsrf();
    assert.equal((await say(other, 'xin chào', convId)).status, 404);
  });
  await test('G10', 'Nhật ký hội thoại không lưu email/SĐT/mã đặt chỗ thật', async () => {
    const { rows } = await query(`SELECT message FROM chatbot_messages WHERE message ~* '(@|0911111111|K7M2QX9P)'`);
    assert.equal(rows.length, 0);
    const { rows: m } = await query(`SELECT sender_type, message FROM chatbot_messages WHERE message LIKE '%[ma-dat-cho]%' LIMIT 1`);
    show('đã che', m[0]); assert.ok(m.length === 1);
  });
  await test('G11', 'Chặn dò mã: tối đa 10 lần tra cứu/15 phút/IP', async () => {
    const out = []; for (let i = 0; i < 12; i++) out.push((await chatbot.answer(`tra cứu vé HX4T8NW${(i % 8) + 2} email x${i}@x.com`, { ip: '9.9.9.9' })).intent);
    assert.equal(out.slice(0, 10).filter((x) => x === 'rate_limited').length, 0); assert.equal(out[10], 'rate_limited'); show('chuỗi intent', out.slice(8));
  });
  await test('G12', 'Rate limit 20 tin/phút/IP -> 429 RATE_LIMITED', async () => {
    let first429 = null; for (let i = 1; i <= 30; i++) { const r = await say(chat, 'xin chào'); if (r.status === 429) { first429 = i; assert.equal(r.json.code, 'RATE_LIMITED'); break; } }
    assert.ok(first429); show('bị chặn ở tin thứ (tính từ lượt này)', first429);
  });

  // ------------------------------------------------------------------ H
  section('H. Trang SSR & bảo mật chung');
  await test('H1', 'Trang staff/admin render đúng dữ liệu, đúng quyền', async () => {
    const p = await staff1.req('GET', '/staff/trips', undefined, { Accept: 'text/html' });
    assert.equal(p.status, 200); assert.match(p.text, /Chuyến được phân công/); assert.match(p.text, /Soát vé/);
    const pp = await staff1.req('GET', `/staff/trips/${soon}/passengers`, undefined, { Accept: 'text/html' });
    assert.equal(pp.status, 200); assert.match(pp.text, /K7M2QX9P-01/); assert.match(pp.text, /Đã check-in/); assert.match(pp.text, /name="csrf-token" content="[^"]+"/);
    const forbidden = await staff2.req('GET', `/staff/trips/${soon}/passengers`, undefined, { Accept: 'text/html' });
    assert.equal(forbidden.status, 403); assert.match(forbidden.text, /403/);
    const d = await admin.req('GET', '/admin/reports', undefined, { Accept: 'text/html' });
    assert.equal(d.status, 200); assert.match(d.text, /Doanh thu thực/); assert.match(d.text, /Tỷ lệ lấp đầy/); assert.match(d.text, /report-data/);
    const lb = await admin.req('GET', '/admin/bookings?status=confirmed', undefined, { Accept: 'text/html' });
    assert.equal(lb.status, 200); assert.match(lb.text, /Quản lý đặt chỗ/);
    const dt = await admin.req('GET', '/admin/bookings/K7M2QX9P', undefined, { Accept: 'text/html' });
    assert.equal(dt.status, 200); assert.match(dt.text, /Hủy đơn|K7M2QX9P/);
    const noAuth = await anon.req('GET', '/admin/reports', undefined, { Accept: 'text/html' });
    assert.equal(noAuth.status, 302); assert.equal(noAuth.headers.get('location'), '/login');
    assert.equal((await cust1.req('GET', '/admin/reports', undefined, { Accept: 'text/html' })).status, 403);
  });
  await test('H2', 'Trang chủ có chat widget; static (bootstrap, chart.js) tự host; header bảo mật helmet', async () => {
    const h = await anon.req('GET', '/', undefined, { Accept: 'text/html' }); assert.equal(h.status, 200); assert.match(h.text, /chat-panel/);
    assert.equal((await anon.req('GET', '/vendor/bootstrap/css/bootstrap.min.css', undefined, { Accept: '*/*' })).status, 200);
    assert.equal((await anon.req('GET', '/vendor/chart.js/chart.umd.js', undefined, { Accept: '*/*' })).status, 200);
    assert.ok(h.headers.get('content-security-policy')); assert.equal(h.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(h.text.includes('cdn.jsdelivr') || h.text.includes('googleapis'), false);
  });
  await test('H3', '/api luôn trả JSON kể cả lỗi: 404 route lạ, body JSON hỏng, không lộ stack/SQL', async () => {
    const a = await admin.req('GET', '/api/v1/khong-ton-tai'); assert.equal(a.status, 404); assert.equal(a.json.code, 'NOT_FOUND');
    const b = await staff1.req('POST', '/api/v1/check-ins', '{"trip_id": ', { 'Content-Type': 'application/json' });
    assert.equal(b.status, 400); assert.equal(b.json.code, 'VALIDATION_ERROR'); show('JSON hỏng', b.json);
    assert.ok(!JSON.stringify([a.json, b.json]).match(/stack|SELECT|pg_|at \//i));
  });

  await new Promise((r) => server.close(r)); await stopSmtp(); await pool.end();
  console.log(`\n==== KẾT QUẢ: ${pass} đạt, ${fail} lỗi, tổng ${pass + fail} ====`);
  if (fail) { failures.forEach((f) => console.log(' - ' + f)); process.exit(1); }
  process.exit(0);
})().catch((e) => { console.error('Lỗi harness:', e); process.exit(2); });
