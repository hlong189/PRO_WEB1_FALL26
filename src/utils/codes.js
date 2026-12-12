'use strict';
const crypto = require('crypto');
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function token(length = 8) {
  const bytes = crypto.randomBytes(length);
  return [...bytes].map((b) => alphabet[b % alphabet.length]).join('');
}
const BOOKING_CODE_RE = /^[A-HJ-NP-Z2-9]{8}$/i;
module.exports = {
  bookingCode: () => token(8),
  ticketCode: () => token(12),
  transactionCode: () => `TXN-${token(10)}`,
  holdToken: () => crypto.randomUUID(),
  isBookingCode: (value) => BOOKING_CODE_RE.test(String(value || '')),
};
