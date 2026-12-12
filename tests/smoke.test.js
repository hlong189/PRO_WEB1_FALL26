'use strict';
/* Smoke test: cần PostgreSQL đã migrate + seed (npm run setup). Bỏ qua nếu không kết nối được DB. */
const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');

let server, base, skip = false;
test.before(async () => {
  try {
    const { createApp } = require('../src/app');
    const app = typeof createApp === 'function' ? createApp() : require('../src/app');
    server = http.createServer(app);
    await new Promise((r) => server.listen(0, r));
    base = `http://127.0.0.1:${server.address().port}`;
    await fetch(base + '/search');
  } catch (e) { skip = e.message; }
});
test.after(() => server && server.close());

for (const [path, status] of [['/', 200], ['/search', 200], ['/bookings/lookup', 200], ['/news', 200], ['/faqs', 200], ['/policies', 200], ['/about', 200], ['/login', 200], ['/khong-ton-tai', 404], ['/admin/dashboard', 302]]) {
  test(`GET ${path} -> ${status}`, async (t) => {
    if (skip) return t.skip(String(skip));
    const r = await fetch(base + path, { redirect: 'manual' });
    assert.strictEqual(r.status, status);
  });
}
