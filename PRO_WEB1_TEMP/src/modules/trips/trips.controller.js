'use strict';
const svc = require('./trips.service');
const { E } = require('../../utils/errors');
const { sendSuccess, sendPage, wrap } = require('../../utils/response');
const { toIsoVn, fmtDate, vnDateString } = require('../../utils/datetime');

const isAjax = (req) => req.get('X-Requested-With') === 'fetch';

/** Dữ liệu chung cho trang tìm kiếm. */
async function buildSearch(req) {
  const p = svc.normalizeSearch(req.query);
  const hasQuery = !!(p.from || p.to || p.from_ref || p.to_ref);
  const out = { p, hasQuery, mode: 'landing', formErrors: {} };
  if (!hasQuery) {
    out.popular = await svc.popularRoutes(3);
    return out;
  }
  // Xác nhận điểm đi/đến (mockup 09 – "Địa điểm cần được xác nhận")
  const [f, t] = await Promise.all([svc.resolveLocation(p.from_ref, p.from), svc.resolveLocation(p.to_ref, p.to)]);
  if (!p.from) out.formErrors.from = 'Vui lòng chọn điểm đi';
  else if (!f.ok) out.formErrors.from = 'Không tìm thấy địa điểm. Hãy kiểm tra tên và chọn từ gợi ý.';
  if (!p.to) out.formErrors.to = 'Vui lòng chọn điểm đến';
  else if (!t.ok) out.formErrors.to = 'Không tìm thấy địa điểm. Hãy kiểm tra tên và chọn từ gợi ý.';
  if (Object.keys(out.formErrors).length) {
    out.mode = 'invalid';
    out.popular = await svc.popularRoutes(3);
    return out;
  }
  out.mode = 'results';
  const [result, days] = await Promise.all([svc.searchTrips(req.query), svc.dayStrip(p)]);
  out.result = result;
  out.days = days;
  return out;
}

const homePage = wrap(async (req, res) => {
  const p = svc.normalizeSearch({});
  const popular = await svc.popularRoutes(3);
  const news = await require('../../config/db').many(`SELECT title, slug, summary, published_at FROM news WHERE status='published' ORDER BY published_at DESC NULLS LAST LIMIT 3`).catch(() => []);
  res.renderMain('trips/home', { title: 'Trang chủ', navActive: 'home', fullWidth: true, p, popular, news, formErrors: {} });
});

const searchPage = wrap(async (req, res) => {
  const data = await buildSearch(req);
  res.renderMain('trips/search', { title: 'Tìm chuyến xe', navActive: 'search', ...data, qsBase: req.query });
});

/** Phần HTML kết quả (AJAX lọc/sắp xếp/phân trang). */
const searchResultsPartial = wrap(async (req, res) => {
  const data = await buildSearch(req);
  if (data.mode !== 'results') return res.status(422).type('html').send('');
  res.render('trips/_results', { layout: false, ...data, qsBase: req.query });
});

const detailPage = wrap(async (req, res) => {
  const includeDraft = !!(req.user && req.user.role === 'admin');
  const trip = await svc.getTripDetail(req.params.id, { includeDraft });
  if (!trip) throw E.notFound('Chuyến xe không tồn tại hoặc chưa mở bán');
  // BUG FIX: available_seats >= 0 sai – khi = 0 (hết chỗ) vẫn trả true; phải là > 0
  const bookable = svc.isTripBookable(trip) && trip.available_seats > 0;
  const stops = trip.stops;
  res.renderMain('trips/detail', {
    title: trip.route_name.replace(' - ', ' → '),
    navActive: 'search',
    trip,
    stops,
    bookable,
    pickups: stops.filter((s) => s.stop_type === 'pickup'),
    dropoffs: stops.filter((s) => s.stop_type === 'dropoff'),
    backUrl: safeBack(req),
  });
});

function safeBack(req) {
  const ref = req.get('Referer') || '';
  try {
    const u = new URL(ref);
    if (u.pathname === '/search' && u.host === req.get('host')) return u.pathname + u.search;
  } catch (_) { /* không có referer */ }
  return '/search';
}

/* ------------------------------- API JSON ------------------------------- */

const tripJson = (t) => ({
  id: t.id,
  trip_code: t.trip_code,
  route: { id: t.route_id, name: t.route_name },
  origin: { name: t.origin_name, province: t.origin_province },
  destination: { name: t.destination_name, province: t.destination_province },
  departure_at: toIsoVn(t.departure_at),
  arrival_at: toIsoVn(t.arrival_at),
  duration_minutes: t.duration_minutes,
  base_price: t.base_price,
  status: t.status,
  bus: { operator: t.operator, bus_type: t.bus_type, license_plate: t.license_plate, amenities: t.amenities || [], total_seats: t.total_seats },
  available_seats: t.available_seats,
  rest_stops: t.rest_count,
});

const apiSuggest = wrap(async (req, res) => {
  const items = await svc.suggestLocations(req.query.q, 8);
  sendSuccess(res, { items });
});

const apiListPublic = wrap(async (req, res) => {
  const r = await svc.searchTrips(req.query);
  sendPage(res, r.items.map(tripJson), { page: r.params.page, limit: r.params.limit, total: r.total });
});

const apiSearch = wrap(async (req, res) => {
  const errors = [];
  const departureId = Number(req.query.departure_station_id);
  const arrivalId = Number(req.query.arrival_station_id);
  const departureDate = String(req.query.departure_date || '');
  if (!Number.isInteger(departureId) || departureId <= 0) errors.push({ field: 'departure_station_id', message: 'Phải chọn bến khởi hành hợp lệ' });
  if (!Number.isInteger(arrivalId) || arrivalId <= 0) errors.push({ field: 'arrival_station_id', message: 'Phải chọn bến đến hợp lệ' });
  const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(departureDate) ? new Date(`${departureDate}T00:00:00Z`) : null;
  if (!parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== departureDate) {
    errors.push({ field: 'departure_date', message: 'Ngày khởi hành phải là ngày hợp lệ theo định dạng YYYY-MM-DD' });
  }
  if (departureId === arrivalId && departureId > 0) errors.push({ field: 'arrival_station_id', message: 'Bến đến phải khác bến khởi hành' });
  if (errors.length) throw E.validation(errors);
  const r = await svc.searchTrips(req.query);
  sendPage(res, r.items.map(tripJson), { page: r.params.page, limit: r.params.limit, total: r.total });
});

const apiDetail = wrap(async (req, res) => {
  const t = await svc.getTripDetail(req.params.id);
  if (!t) throw E.notFound('Không tìm thấy chuyến xe');
  sendSuccess(res, {
    ...tripJson({ ...t, total_seats: t.seat_count, rest_count: t.stops.filter((s) => s.stop_type === 'rest').length }),
    stops: t.stops.map((s) => ({ id: s.id, stop_id: s.stop_id, name: s.stop_name, address: s.stop_address, station: s.station_name, stop_type: s.stop_type, stop_order: s.stop_order, scheduled_at: toIsoVn(s.scheduled_at), rest_minutes: s.rest_minutes })),
    bookable: svc.isTripBookable(t) && t.available_seats > 0,
  });
});

const apiStops = wrap(async (req, res) => {
  const t = await svc.getTripDetail(req.params.id);
  if (!t) throw E.notFound('Không tìm thấy chuyến xe');
  sendSuccess(res, { items: t.stops.map((s) => ({ id: s.id, name: s.stop_name, address: s.stop_address, station: s.station_name, stop_type: s.stop_type, stop_order: s.stop_order, scheduled_at: toIsoVn(s.scheduled_at), rest_minutes: s.rest_minutes })) });
});

module.exports = {
  homePage, searchPage, searchResultsPartial, detailPage, apiSuggest, apiListPublic, apiSearch, apiDetail, apiStops, tripJson, isAjax, fmtDate, vnDateString };
