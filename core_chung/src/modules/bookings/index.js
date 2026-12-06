/* modules/bookings - TV4 sở hữu. BẢN TỐI THIỂU để TV5 chạy được độc lập:
   chỉ có các hàm ĐỌC mà module tickets/chatbot cần. Khi TV4 merge, giữ nguyên chữ ký hàm. */
const { query } = require('../../config/db');

async function findBookingByCode(code) {
  const { rows } = await query(
    `SELECT id, booking_code, user_id, trip_id, status, total_amount,
            contact_name, contact_email, contact_phone
       FROM bookings WHERE booking_code = $1`, [code]);
  return rows[0] || null;
}

/** "Chủ đơn" theo API.md 3.3: admin | customer sở hữu | guest có mã trong session.guestBookings */
function canAccessBooking(req, booking) {
  if (!booking) return false;
  const u = req.user;
  if (u && u.role === 'admin') return true;
  if (u && booking.user_id && booking.user_id === u.id) return true;
  const guest = (req.session && req.session.guestBookings) || [];
  return guest.includes(booking.booking_code);
}

/** Tra cứu bằng mã + email/SĐT. Sai bất kỳ trường nào -> null (cùng một kết quả). */
async function lookupBooking(code, contact) {
  const b = await findBookingByCode(String(code || '').toUpperCase());
  if (!b) return null;
  const c = String(contact || '').trim().toLowerCase();
  if (c && (b.contact_email.toLowerCase() === c || b.contact_phone === c)) return b;
  return null;
}

module.exports = { findBookingByCode, canAccessBooking, lookupBooking };
