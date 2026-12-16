'use strict';
/** 63 tỉnh/thành Việt Nam (tên chuẩn dùng trong hệ thống). */
const PROVINCES = [
  'An Giang', 'Bà Rịa - Vũng Tàu', 'Bạc Liêu', 'Bắc Giang', 'Bắc Kạn', 'Bắc Ninh', 'Bến Tre', 'Bình Dương', 'Bình Định', 'Bình Phước', 'Bình Thuận',
  'Cà Mau', 'Cao Bằng', 'Cần Thơ', 'Đà Nẵng', 'Đắk Lắk', 'Đắk Nông', 'Điện Biên', 'Đồng Nai', 'Đồng Tháp', 'Gia Lai', 'Hà Giang', 'Hà Nam', 'Hà Nội',
  'Hà Tĩnh', 'Hải Dương', 'Hải Phòng', 'Hậu Giang', 'Hòa Bình', 'Hưng Yên', 'Khánh Hòa', 'Kiên Giang', 'Kon Tum', 'Lai Châu', 'Lâm Đồng', 'Lạng Sơn',
  'Lào Cai', 'Long An', 'Nam Định', 'Nghệ An', 'Ninh Bình', 'Ninh Thuận', 'Phú Thọ', 'Phú Yên', 'Quảng Bình', 'Quảng Nam', 'Quảng Ngãi', 'Quảng Ninh',
  'Quảng Trị', 'Sóc Trăng', 'Sơn La', 'Tây Ninh', 'Thái Bình', 'Thái Nguyên', 'Thanh Hóa', 'Thừa Thiên Huế', 'Tiền Giang', 'TP. Hồ Chí Minh', 'Trà Vinh',
  'Tuyên Quang', 'Vĩnh Long', 'Vĩnh Phúc', 'Yên Bái',
];
const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const ALIASES = { 'tp ho chi minh': 'TP. Hồ Chí Minh', 'ho chi minh': 'TP. Hồ Chí Minh', 'sai gon': 'TP. Hồ Chí Minh', 'tphcm': 'TP. Hồ Chí Minh', 'hcm': 'TP. Hồ Chí Minh', 'thanh pho ho chi minh': 'TP. Hồ Chí Minh', 'ba ria vung tau': 'Bà Rịa - Vũng Tàu', 'hue': 'Thừa Thiên Huế' };
const INDEX = new Map(PROVINCES.map((p) => [fold(p), p]));
Object.entries(ALIASES).forEach(([k, v]) => INDEX.set(k, v));
/** Chuẩn hóa về tên chuẩn; trả null nếu không phải tỉnh/thành hợp lệ (gõ thiếu, sai chính tả...). */
const canonicalProvince = (v) => INDEX.get(fold(v)) || null;
module.exports = { PROVINCES, canonicalProvince };
