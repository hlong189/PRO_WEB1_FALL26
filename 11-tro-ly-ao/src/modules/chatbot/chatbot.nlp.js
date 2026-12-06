/* Bộ phân tích câu hỏi tiếng Việt theo luật (rule-based). Không gọi dịch vụ ngoài. */
const { todayVN, addDays } = require('../../utils/datetime');

/** "Đà Lạt" -> "da lat"; bỏ dấu, chữ thường, ký tự lạ thành khoảng trắng */
function normalize(text) {
  return String(text || '').toLowerCase()
    .normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

// Tên gọi thông dụng -> tên tỉnh đã chuẩn hóa (chỉ dùng khi tỉnh đó có trong DB)
const ALIASES = {
  'ho chi minh': ['tphcm', 'tp hcm', 'hcm', 'sai gon', 'saigon', 'sg', 'tp ho chi minh'],
  'vung tau': ['ba ria vung tau', 'brvt'],
};

/** Trả các tỉnh xuất hiện trong câu, theo thứ tự xuất hiện, kèm từ đứng ngay trước nó */
function findProvinces(message, provinces) {
  const padded = ` ${normalize(message)} `;
  const found = [];
  for (const name of provinces) {
    const key = normalize(name);
    const keys = [key, ...(ALIASES[key] || [])];
    let best = -1;
    for (const k of keys) {
      const i = padded.indexOf(` ${k} `);
      if (i !== -1 && (best === -1 || i < best)) best = i;
    }
    if (best !== -1) {
      const before = padded.slice(0, best).trim().split(' ').pop() || '';
      found.push({ name, pos: best, before });
    }
  }
  return found.sort((a, b) => a.pos - b.pos);
}

/** Gán vai trò điểm đi / điểm đến: "từ X", "đến/tới/đi/về Y"; còn lại theo thứ tự xuất hiện */
function resolveRoute(found) {
  let origin = null; let destination = null;
  for (const f of found) {
    if (f.before === 'tu' && !origin) origin = f.name;
    else if (['den', 'toi', 'di', 've'].includes(f.before) && !destination) destination = f.name;
  }
  const rest = found.map((f) => f.name).filter((n) => n !== origin && n !== destination);
  if (!origin && rest.length) origin = rest.shift();
  if (!destination && rest.length) destination = rest.shift();
  return { origin, destination };
}

const validDate = (y, m, d) => {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};
const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

/** @returns {{date:string|null, invalid:boolean}} ngày theo giờ VN dạng YYYY-MM-DD */
function extractDate(message, now = new Date()) {
  const today = todayVN(now);
  const n = ` ${normalize(message)} `;
  if (/ hom nay /.test(n)) return { date: today, invalid: false };
  if (/ (ngay )?mai /.test(n)) return { date: addDays(today, 1), invalid: false };
  if (/ (ngay )?(mot|kia) /.test(n) && / ngay (mot|kia) /.test(n)) return { date: addDays(today, 2), invalid: false };

  const raw = String(message).toLowerCase();
  let m = raw.match(/\b(\d{1,2})[/\-.](\d{1,2})(?:[/\-.](\d{2,4}))?\b/);
  if (!m) {
    const t = normalize(message).match(/ngay (\d{1,2}) thang (\d{1,2})(?: nam (\d{4}))?/);
    if (t) m = t;
  }
  if (m) {
    const d = Number(m[1]); const mo = Number(m[2]);
    const curYear = Number(today.slice(0, 4));
    let y = m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : curYear;
    if (!validDate(y, mo, d)) return { date: null, invalid: true };
    let out = iso(y, mo, d);
    if (!m[3] && out < today) { y += 1; if (!validDate(y, mo, d)) return { date: null, invalid: true }; out = iso(y, mo, d); }
    return { date: out, invalid: false };
  }
  return { date: null, invalid: false };
}

function extractPassengers(message) {
  const m = normalize(message).match(/\b(\d{1,2}) (nguoi|khach|ve|cho|ghe|hanh khach)\b/);
  const n = m ? Number(m[1]) : 1;
  return Math.min(Math.max(n, 1), 5);
}

const BOOKING_CODE_RE = /\b[A-HJ-NP-Z2-9]{8}\b/g;
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_RE = /(?:\+84|0)\d{9}\b/;

function extractLookup(message) {
  const upper = String(message).toUpperCase();
  const lookupWords = /(tra cuu|kiem tra|xem ve|ma dat cho|ma ve|booking|don dat)/.test(normalize(message));
  const candidates = (upper.match(BOOKING_CODE_RE) || []).filter((c) => /\d/.test(c) || lookupWords);
  const email = (String(message).match(EMAIL_RE) || [null])[0];
  const phone = (String(message).match(PHONE_RE) || [null])[0];
  return { wantsLookup: lookupWords || candidates.length > 0, code: candidates[0] || null, contact: email || phone };
}

/** Che email/SĐT/mã đặt chỗ trước khi lưu log hội thoại (không lưu dữ liệu nhạy cảm) */
function maskSensitive(message) {
  return String(message)
    .replace(EMAIL_RE, '[email]')
    .replace(/(?:\+84|0)\d{9}\b/g, '[sdt]')
    .replace(BOOKING_CODE_RE, (c) => (/\d/.test(c) ? '[ma-dat-cho]' : c));
}

const STOP = new Set(['the', 'nao', 'khong', 'cua', 'cho', 'toi', 'minh', 'ban', 'la', 'co', 'duoc', 'va', 'hay', 'nhu', 'gi', 'a',
  've', 'xe', 'nha', 'xin', 'vui', 'long', 'cho', 'hoi', 'voi', 'nhe', 'thi', 'bao', 'nhieu']);
const tokens = (s) => normalize(s).split(' ').filter((w) => w.length >= 3 && !STOP.has(w));

/** Chấm điểm câu hỏi FAQ theo số từ khóa trùng; chỉ trả khi đủ tin cậy (>= 2 từ trùng) */
function bestFaq(message, faqs) {
  const msg = new Set(tokens(message));
  let best = null; let bestScore = 0;
  for (const f of faqs) {
    const qt = new Set(tokens(f.question));
    let score = 0;
    msg.forEach((w) => { if (qt.has(w)) score += 1; });
    if (score > bestScore) { best = f; bestScore = score; }
  }
  return bestScore >= 2 ? best : null;
}

const isGreeting = (m) => /^(xin chao|chao|hello|hi|alo|chao ban)( |$)/.test(normalize(m));
const wantsCancelInfo = (m) => /( huy | hoan tien | hoan ve | tra ve )/.test(` ${normalize(m)} `);
const wantsTripSearch = (m) => /( chuyen | ve xe | tim | dat ve | con ve | con cho | gio )/.test(` ${normalize(m)} `);

module.exports = {
  normalize, findProvinces, resolveRoute, extractDate, extractPassengers,
  extractLookup, maskSensitive, bestFaq, isGreeting, wantsCancelInfo, wantsTripSearch,
};
