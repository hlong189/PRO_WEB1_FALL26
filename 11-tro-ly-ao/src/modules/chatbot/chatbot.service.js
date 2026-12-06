/* Chatbot CHỈ ĐỌC (DESIGN 8.3): tìm chuyến, tra cứu vé, chính sách/FAQ.
   Mọi con số (giá, giờ, ghế, % hoàn tiền) lấy từ DB; không có dữ liệu thì nói rõ là không có. */
const { query } = require('../../config/db');
const config = require('../../config');
const { todayVN, formatDateTimeVN } = require('../../utils/datetime');
const { formatVND } = require('../../utils/money');
const { E } = require('../../utils/errors');
const catalog = require('../catalog');
const trips = require('../trips');
const bookings = require('../bookings');
const bookingAdmin = require('../booking-admin');
const nlp = require('./chatbot.nlp');
const repo = require('./chatbot.repository');

const HELP = 'Mình có thể giúp bạn: (1) tìm chuyến xe, ví dụ "Chuyến TP.HCM đi Đà Lạt ngày mai"; ' +
  '(2) tra cứu vé – cần mã đặt chỗ và email hoặc SĐT đã dùng khi đặt; (3) giải đáp chính sách hủy vé, hoàn tiền và các câu hỏi thường gặp.';

// Chống dò mã đặt chỗ qua chatbot: tối đa 10 lần tra cứu / 15 phút / IP (giống POST /bookings/lookup)
const lookupHits = new Map();
function lookupAllowed(ip, now = Date.now()) {
  const arr = (lookupHits.get(ip) || []).filter((t) => now - t < 15 * 60 * 1000);
  if (arr.length >= 10) { lookupHits.set(ip, arr); return false; }
  arr.push(now); lookupHits.set(ip, arr); return true;
}

const reply = (intent, text, extra = {}) => ({ intent, reply: text, ...extra });

async function handleLookup(lk, ip) {
  if (!lk.code) return reply('lookup_need_code', 'Bạn vui lòng gửi mã đặt chỗ (8 ký tự) và email hoặc SĐT đã dùng khi đặt vé để mình tra cứu.');
  if (!lk.contact) return reply('lookup_need_contact', 'Để bảo mật, bạn vui lòng gửi kèm email hoặc SĐT đã dùng khi đặt vé cùng mã đặt chỗ nhé.');
  if (!lookupAllowed(ip)) return reply('rate_limited', 'Bạn tra cứu quá nhiều lần, vui lòng thử lại sau ít phút.');

  const b = await bookings.lookupBooking(lk.code, lk.contact);
  // Sai mã hay sai liên hệ đều trả CÙNG một thông báo (không tiết lộ mã có tồn tại)
  if (!b) return reply('lookup_not_found', 'Không tìm thấy đơn với thông tin đã nhập. Bạn kiểm tra lại mã đặt chỗ và email/SĐT giúp mình nhé.');

  const d = await bookingAdmin.detail(b.booking_code);
  const label = { pending: 'đang chờ thanh toán', confirmed: 'đã xác nhận', cancelled: 'đã hủy', expired: 'đã hết hạn giữ chỗ' }[d.status];
  const seats = d.passengers.map((p) => p.seat_number).join(', ');
  let text = `Đơn ${d.booking_code} ${label}. Tuyến ${d.trip.route_name}, khởi hành ${formatDateTimeVN(d.trip.departure_at)}. Ghế: ${seats}.`;
  const ticketStates = { valid: 'hợp lệ', checked_in: 'đã check-in', cancelled: 'đã hủy' };
  const tk = d.passengers.filter((p) => p.ticket_code);
  if (tk.length) text += ' Vé: ' + tk.map((p) => `${p.ticket_code} (${ticketStates[p.ticket_status]})`).join('; ') + '.';
  else if (d.status === 'pending') text += ' Vé sẽ được phát hành sau khi thanh toán thành công.';
  return reply('lookup', text, {
    booking: { booking_code: d.booking_code, status: d.status, route_name: d.trip.route_name,
               departure_at: d.trip.departure_at, seats: d.passengers.map((p) => p.seat_number) },
  });
}

async function handleTripSearch(message) {
  const provinces = await catalog.getStationProvinces();
  const { origin, destination } = nlp.resolveRoute(nlp.findProvinces(message, provinces));
  if (!origin || !destination) {
    return reply('trip_need_route', `Bạn muốn đi từ đâu đến đâu? Hiện hệ thống có bến tại: ${provinces.join(', ')}.`);
  }
  if (origin === destination) return reply('trip_need_route', 'Điểm đi và điểm đến đang trùng nhau, bạn kiểm tra lại giúp mình nhé.');

  const { date, invalid } = nlp.extractDate(message);
  if (invalid) return reply('trip_need_date', 'Ngày bạn nhập không hợp lệ. Bạn nhập lại theo dạng 20/12 hoặc "ngày mai" nhé.');
  if (!date) return reply('trip_need_date', `Bạn muốn đi ${origin} → ${destination} vào ngày nào? (ví dụ: "ngày mai" hoặc "20/12")`);
  if (date < todayVN()) return reply('trip_past_date', 'Ngày đi đã qua, bạn chọn một ngày từ hôm nay trở đi nhé.');

  const passengers = nlp.extractPassengers(message);
  const found = await trips.searchTrips({ departureProvince: origin, arrivalProvince: destination, date, passengers, limit: 5 });
  const url = `/trips?departure_province=${encodeURIComponent(origin)}&arrival_province=${encodeURIComponent(destination)}` +
    `&departure_date=${date}&passengers=${passengers}`;
  if (found.length === 0) {
    return reply('trip_none', `Hiện không có chuyến ${origin} → ${destination} ngày ${date.split('-').reverse().join('/')} còn đủ ${passengers} chỗ. ` +
      'Bạn thử chọn ngày khác nhé.', { trips: [], suggestions: [{ label: 'Tìm chuyến ngày khác', url }] });
  }
  const lines = found.map((t) => `• ${formatDateTimeVN(t.departure_at).slice(11)} – ${formatVND(t.price)}/ghế – còn ${t.available_seats} ghế`);
  return reply('trip_search',
    `Có ${found.length} chuyến ${origin} → ${destination} ngày ${date.split('-').reverse().join('/')}:\n${lines.join('\n')}`,
    { trips: found.map((t) => ({ trip_id: t.id, route_name: t.route_name, departure_at: t.departure_at,
        price: t.price, available_seats: t.available_seats })),
      suggestions: [{ label: 'Xem và đặt chuyến', url }] });
}

async function handleCancelInfo() {
  const rules = await catalog.listCancellationRules();
  if (!rules.length) return reply('policy_none', 'Hiện hệ thống chưa có quy định hoàn tiền chi tiết. Bạn vui lòng liên hệ nhà xe để được hỗ trợ.');
  const lines = rules.map((r, i) => {
    const upper = rules[i - 1];
    const range = upper ? `từ ${r.min_hours_before_departure} đến dưới ${upper.min_hours_before_departure} giờ` : `từ ${r.min_hours_before_departure} giờ trở lên`;
    return `• Hủy trước giờ khởi hành ${range}: hoàn ${r.refund_percent}%`;
  });
  return reply('policy_cancel', `Chính sách hủy vé hiện hành:\n${lines.join('\n')}\nKhông hủy được sau khi chuyến đã xuất bến.`,
    { suggestions: [{ label: 'Xem chính sách', url: '/policies/huy-ve' }] });
}

async function answer(message, { ip }) {
  if (nlp.isGreeting(message)) return reply('greeting', `Xin chào! ${HELP}`);

  const lk = nlp.extractLookup(message);
  if (lk.wantsLookup) return handleLookup(lk, ip);

  if (nlp.wantsCancelInfo(message)) return handleCancelInfo();

  const hasRoute = nlp.resolveRoute(nlp.findProvinces(message, await catalog.getStationProvinces()));
  if (hasRoute.origin || hasRoute.destination) {
    if (nlp.wantsTripSearch(message) || (hasRoute.origin && hasRoute.destination)) return handleTripSearch(message);
  }

  const faq = nlp.bestFaq(message, await catalog.listActiveFaqs());
  if (faq) return reply('faq', faq.answer, { question: faq.question });

  return reply('fallback', `Mình chưa tìm thấy thông tin phù hợp trong hệ thống. ${HELP}`);
}

/** Điểm vào: lưu hội thoại (đã che dữ liệu nhạy cảm) rồi trả lời */
async function handleMessage({ message, conversationId, user, sessionId, ip }) {
  let convId = conversationId;
  if (convId) {
    const own = await repo.findOwnedConversation({ query }, { id: convId, userId: user && user.id, sessionId });
    if (!own) throw E.notFound('Không tìm thấy cuộc hội thoại');
  } else {
    convId = await repo.createConversation({ query }, { userId: user && user.id, sessionId });
  }
  await repo.addMessage({ query }, convId, 'user', nlp.maskSensitive(message));

  const result = await answer(message, { ip });

  const stored = result.intent.startsWith('lookup') && result.booking ? 'Đã trả lời yêu cầu tra cứu đơn' : result.reply;
  await repo.addMessage({ query }, convId, 'bot', stored);
  return { conversation_id: convId, mode: config.chatbotApiKey ? 'rule-based (LLM chưa bật)' : 'rule-based', ...result };
}

module.exports = { handleMessage, answer };
