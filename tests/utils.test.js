'use strict';
const test = require('node:test');
const assert = require('node:assert');
const codes = require('../src/utils/codes');
const { parseMoney } = require('../src/utils/money');
const { sign, verify } = (() => { try { return require('../src/modules/tickets/tickets.service'); } catch { return {}; } })();

test('mã đặt chỗ gồm 8 ký tự hợp lệ', () => {
  for (let i = 0; i < 50; i++) assert.ok(codes.isBookingCode(codes.bookingCode()));
  assert.ok(!codes.isBookingCode('abc'));
  assert.ok(!codes.isBookingCode('O0I1LLLL'));
});
test('mã giao dịch có tiền tố TXN-', () => assert.match(codes.transactionCode(), /^TXN-[A-Z0-9]{10}$/));
test('mã vé dài 12 ký tự', () => assert.strictEqual(codes.ticketCode().length, 12));
test('parseMoney', () => { assert.strictEqual(parseMoney('150.000'), 150000); assert.strictEqual(parseMoney(2500), 2500); assert.strictEqual(parseMoney(''), 0); });
