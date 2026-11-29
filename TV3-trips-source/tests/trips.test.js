'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseTripForm } = require('../src/modules/trips/trips.validation');
const svc = require('../src/modules/trips/trips.service');

test('isTripBookable: chỉ chuyến active và chưa xuất bến', () => {
  const future = new Date(Date.now() + 3600e3), past = new Date(Date.now() - 3600e3);
  assert.equal(svc.isTripBookable({ status: 'active', departure_at: future }), true);
  assert.equal(svc.isTripBookable({ status: 'active', departure_at: past }), false);
  assert.equal(svc.isTripBookable({ status: 'draft', departure_at: future }), false);
  assert.equal(svc.isTripBookable(null), false);
});

test('parseRef: station / province / sai định dạng', () => {
  assert.deepEqual(svc.parseRef('s:12'), { kind: 'station', value: 12 });
  assert.deepEqual(svc.parseRef('p:Lâm Đồng'), { kind: 'province', value: 'Lâm Đồng' });
  assert.equal(svc.parseRef('s:abc'), null);
  assert.equal(svc.parseRef('x:1'), null);
});

test('normalizeSearch: ngày quá khứ → hôm nay, bộ lọc rác bị bỏ', () => {
  const p = svc.normalizeSearch({ date: '2000-01-01', slot: ['6-12', 'zzz'], sort: 'hack', passengers: '99', price_min: '-5' });
  assert.ok(p.date >= '2026-01-01');
  assert.deepEqual(p.slots, ['6-12']);
  assert.equal(p.sort, 'recommended');
  assert.equal(p.passengers, 5);
});

const base = { route_id: '1', bus_id: '2', departure_at: '2031-01-10T22:00', arrival_at: '2031-01-11T04:30', base_price: '280.000', stops: { 0: { stop_id: '1', stop_type: 'pickup' }, 1: { stop_id: '2', stop_type: 'dropoff' } }, staff_ids: ['3'] };

test('parseTripForm: dữ liệu hợp lệ', () => {
  const r = parseTripForm(base);
  assert.equal(r.errors.length, 0);
  assert.equal(r.value.base_price, 280000);
  assert.equal(r.value.stops.length, 2);
  assert.deepEqual(r.value.staff_ids, [3]);
});

test('parseTripForm: giờ đến trước giờ đi, giá 0, điểm ngoài khoảng chạy', () => {
  assert.ok(parseTripForm({ ...base, arrival_at: '2031-01-10T21:00' }).fieldErrors.arrival_at);
  assert.ok(parseTripForm({ ...base, base_price: '0' }).fieldErrors.base_price);
  const r = parseTripForm({ ...base, stops: [{ stop_id: 1, stop_type: 'pickup', scheduled_at: '2031-01-09T10:00' }] });
  assert.ok(r.fieldErrors['stops.0.scheduled_at']);
});

test('parseTripForm: thiếu trường bắt buộc', () => {
  const r = parseTripForm({});
  assert.ok(r.fieldErrors.route_id && r.fieldErrors.bus_id && r.fieldErrors.departure_at);
});
