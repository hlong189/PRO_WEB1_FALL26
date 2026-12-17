'use strict';
const admin = require('./trips.admin.service');
const base = require('./trips.service');
const { parseTripForm, apiTripSchema } = require('./trips.validation');
const { E, AppError } = require('../../utils/errors');
const { sendSuccess, sendCreated, sendPage, parsePaging, wrap } = require('../../utils/response');
const { toInputLocal, parseInputLocal, toIsoVn } = require('../../utils/datetime');
const { parseOrThrow } = require('../../utils/validation');
const { tripJson } = require('./trips.controller');

const LOCKED_NOTE = 'Chuyến đã có đơn đặt vé nên tuyến, xe, giờ chạy và điểm đón/trả được khóa. Bạn vẫn có thể đổi giá và nhân viên phụ trách.';

/* --------------------------- Trang danh sách --------------------------- */

const indexPage = wrap(async (req, res) => {
  const paging = parsePaging(req.query, { page: 1, limit: 8 });
  const [list, options] = await Promise.all([admin.listTrips(req.query, paging), admin.formOptions()]);
  res.renderAdmin('trips/admin/index', {
    title: 'Quản lý chuyến xe',
    adminActive: 'trips',
    list,
    routes: options.routes,
    filters: { q: req.query.q || '', route_id: req.query.route_id || '', date: req.query.date || '', status: req.query.status || '' },
    pg: { page: paging.page, limit: paging.limit, total: list.total },
    baseQuery: req.query,
  });
});

/* --------------------------- Form tạo / sửa --------------------------- */

function emptyForm() {
  return { route_id: '', bus_id: '', departure_at: '', arrival_at: '', base_price: '', stops: [], staff_ids: [] };
}

/** Chuyển bản ghi DB → giá trị form (datetime-local theo giờ VN). */
function tripToForm(t) {
  return {
    route_id: t.route_id,
    bus_id: t.bus_id,
    departure_at: toInputLocal(t.departure_at),
    arrival_at: toInputLocal(t.arrival_at),
    base_price: t.base_price,
    stops: t.stops.map((s) => ({ stop_id: s.stop_id, stop_type: s.stop_type, scheduled_at: toInputLocal(s.scheduled_at), rest_minutes: s.rest_minutes || '', label: s.stop_name })),
    staff_ids: t.staff.map((u) => u.id),
  };
}

/** Giữ giá trị người dùng nhập để render lại form khi lỗi. */
function bodyToForm(body) {
  const arr = (v) => (v === undefined ? [] : Array.isArray(v) ? v : typeof v === 'object' ? Object.keys(v).sort((a, b) => a - b).map((k) => v[k]) : [v]);
  return {
    route_id: body.route_id || '', bus_id: body.bus_id || '', departure_at: body.departure_at || '', arrival_at: body.arrival_at || '', base_price: body.base_price || '',
    stops: arr(body.stops).map((s) => ({ stop_id: s.stop_id, stop_type: s.stop_type, scheduled_at: s.scheduled_at || '', rest_minutes: s.rest_minutes || '' })),
    staff_ids: arr(body.staff_ids).map(Number),
  };
}

async function renderForm(req, res, { mode, trip, form, errors = {}, conflict = null, formError = null, status = 200 }) {
  const options = await admin.formOptions();
  res.status(status);
  res.renderAdmin('trips/admin/form', {
    title: mode === 'new' ? 'Tạo chuyến xe' : 'Chỉnh sửa chuyến xe',
    adminActive: 'trips',
    mode,
    trip: trip || null,
    form,
    errors,
    conflict,
    formError,
    options,
    locked: !!(trip && trip.active_bookings > 0),
    lockedNote: LOCKED_NOTE,
  });
}

const newPage = wrap(async (req, res) => {
  const form = emptyForm();
  if (req.query.route_id) form.route_id = Number(req.query.route_id) || '';
  await renderForm(req, res, { mode: 'new', form });
});

const createAction = wrap(async (req, res) => {
  const parsed = parseTripForm(req.body);
  const form = bodyToForm(req.body);
  if (parsed.errors.length) return renderForm(req, res, { mode: 'new', form, errors: parsed.fieldErrors, formError: 'Vui lòng kiểm tra lại các trường được đánh dấu.', status: 400 });
  try {
    const id = await admin.createTrip(parsed.value);
    res.flashRedirect(`/admin/trips/${id}`, 'success', 'Đã tạo chuyến thành công. Kiểm tra thông tin và mở bán khi sẵn sàng.');
  } catch (e) {
    if (e instanceof AppError && e.code === 'BUS_TIME_CONFLICT') {
      return renderForm(req, res, { mode: 'new', form, errors: { bus_id: 'Trùng lịch chạy của xe' }, conflict: e.data, formError: e.message, status: 409 });
    }
    if (e instanceof AppError && e.status === 400 && e.errors) {
      const fe = {}; e.errors.forEach((x) => { if (!fe[x.field]) fe[x.field] = x.message; });
      return renderForm(req, res, { mode: 'new', form, errors: fe, formError: e.message, status: 400 });
    }
    throw e;
  }
});

const editPage = wrap(async (req, res) => {
  const trip = await admin.getForAdmin(req.params.id);
  if (!trip) throw E.notFound('Không tìm thấy chuyến xe');
  if (!['draft', 'active'].includes(trip.status)) {
    return res.flashRedirect(`/admin/trips/${trip.id}`, 'warning', 'Chuyến ở trạng thái này không thể chỉnh sửa.');
  }
  await renderForm(req, res, { mode: 'edit', trip, form: tripToForm(trip) });
});

const updateAction = wrap(async (req, res) => {
  const trip = await admin.getForAdmin(req.params.id);
  if (!trip) throw E.notFound('Không tìm thấy chuyến xe');
  const parsed = parseTripForm(req.body);
  const form = bodyToForm(req.body);
  if (parsed.errors.length) return renderForm(req, res, { mode: 'edit', trip, form, errors: parsed.fieldErrors, formError: 'Vui lòng kiểm tra lại các trường được đánh dấu.', status: 400 });
  try {
    await admin.updateTrip(trip.id, parsed.value);
    res.flashRedirect(`/admin/trips/${trip.id}`, 'success', 'Đã lưu thay đổi chuyến xe.');
  } catch (e) {
    if (e instanceof AppError && e.code === 'BUS_TIME_CONFLICT') {
      return renderForm(req, res, { mode: 'edit', trip, form, errors: { bus_id: 'Trùng lịch chạy của xe' }, conflict: e.data, formError: e.message, status: 409 });
    }
    if (e instanceof AppError && [400, 422].includes(e.status)) {
      const fe = {}; (e.errors || []).forEach((x) => { if (!fe[x.field]) fe[x.field] = x.message; });
      return renderForm(req, res, { mode: 'edit', trip, form, errors: fe, formError: e.message, status: e.status });
    }
    throw e;
  }
});

/* --------------------------- Chi tiết / trạng thái --------------------------- */

const showPage = wrap(async (req, res) => {
  const trip = await admin.getForAdmin(req.params.id);
  if (!trip) throw E.notFound('Không tìm thấy chuyến xe');
  const checks = trip.status === 'draft' ? await admin.publishChecklist(trip) : [];
  const preview = await admin.cancelPreview(trip.id);
  const seatStats = await require('../../config/db').one(
    `SELECT count(*) FILTER (WHERE status='booked')::int AS booked, count(*) FILTER (WHERE status='held' AND held_until >= now())::int AS held,
            count(*) FILTER (WHERE status='available' OR (status='held' AND held_until < now()))::int AS available, count(*)::int AS total
       FROM trip_seats WHERE trip_id = $1`,
    [trip.id]
  );
  res.renderAdmin('trips/admin/show', {
    title: `Chuyến ${trip.trip_code || '#' + trip.id}`,
    adminActive: 'trips',
    trip,
    checks,
    ready: checks.length > 0 && checks.every((c) => c.ok),
    preview,
    seatStats,
    nextStatuses: admin.STATUS_FLOW[trip.status] || [],
  });
});

const statusAction = (to) =>
  wrap(async (req, res) => {
    const reason = String(req.body.reason || '').trim().slice(0, 255);
    if (to === 'cancelled' && req.body.confirm !== 'on' && req.body.confirm !== 'true') {
      return res.flashRedirect(`/admin/trips/${req.params.id}`, 'error', 'Bạn cần tích xác nhận trước khi hủy chuyến.');
    }
    try {
      await admin.changeStatus(Number(req.params.id), to, { reason });
    } catch (e) {
      if (e instanceof AppError && [404, 422].includes(e.status)) return res.flashRedirect(`/admin/trips/${req.params.id}`, 'error', e.message);
      throw e;
    }
    const msg = { active: 'Đã mở bán chuyến. Hệ thống đã khởi tạo sơ đồ ghế.', departed: 'Đã chuyển chuyến sang "Đã xuất bến".', completed: 'Đã đánh dấu chuyến hoàn thành.', cancelled: 'Đã hủy chuyến. Các đặt chỗ liên quan đã được xử lý.' }[to];
    res.flashRedirect(`/admin/trips/${req.params.id}`, 'success', msg);
  });

/* --------------------------- AJAX cho form --------------------------- */

const routeDefaults = wrap(async (req, res) => {
  const id = Number(req.query.route_id);
  if (!Number.isInteger(id) || id <= 0) throw E.validation([{ field: 'route_id', message: 'Thiếu tuyến đường' }]);
  sendSuccess(res, await admin.routeDefaults(id));
});

<<<<<<< HEAD
=======
const busOptions = wrap(async (req, res) => {
  const route = Number(req.query.route_id);
  const dep = parseInputLocal(req.query.departure_at);
  const arr = parseInputLocal(req.query.arrival_at);
  if (!Number.isInteger(route) || route <= 0 || !dep || !arr || arr <= dep) return sendSuccess(res, { checked: false, buses: {} });
  sendSuccess(res, { checked: true, min_rest: admin.MIN_REST_MINUTES, buses: await admin.busOptions(route, dep, arr, Number(req.query.exclude) || 0) });
});

>>>>>>> 440519b (Cap nhat source code moi)
const busCheck = wrap(async (req, res) => {
  const bus = Number(req.query.bus_id);
  const dep = parseInputLocal(req.query.departure_at);
  const arr = parseInputLocal(req.query.arrival_at);
  if (!Number.isInteger(bus) || !dep || !arr || arr <= dep) return sendSuccess(res, { checked: false });
  const exclude = Number(req.query.exclude) || 0;
<<<<<<< HEAD
=======
  const route = Number(req.query.route_id) || 0;
  const problems = route ? (await admin.busProblems(bus, route, dep, arr, exclude)).filter((x) => x.code !== 'overlap').map((x) => x.message) : [];
>>>>>>> 440519b (Cap nhat source code moi)
  const conflicts = await admin.findBusConflicts(bus, dep, arr, exclude);
  const alternatives = conflicts.length ? await admin.alternativeBuses(bus, dep, arr, exclude) : [];
  sendSuccess(res, {
    checked: true,
<<<<<<< HEAD
    available: conflicts.length === 0,
=======
    available: conflicts.length === 0 && problems.length === 0,
    problems,
>>>>>>> 440519b (Cap nhat source code moi)
    conflicts: conflicts.map((c) => ({ id: c.id, trip_code: c.trip_code, status: c.status, route_name: c.route_name, departure_at: toInputLocal(c.departure_at), arrival_at: toInputLocal(c.arrival_at) })),
    alternatives,
  });
});

/* --------------------------- API JSON (admin) --------------------------- */

const apiList = wrap(async (req, res) => {
  const paging = parsePaging(req.query);
  const list = await admin.listTrips(req.query, paging);
  sendPage(res, list.items.map((t) => ({ ...tripJson({ ...t, origin_name: t.origin_province, destination_name: t.destination_province, route_id: undefined }), id: t.id })), { page: paging.page, limit: paging.limit, total: list.total });
});

const apiGet = wrap(async (req, res) => {
  const t = await admin.getForAdmin(req.params.id);
  if (!t) throw E.notFound('Không tìm thấy chuyến xe');
  sendSuccess(res, t);
});

const apiCreate = wrap(async (req, res) => {
  const body = { ...req.body };
  const r = parseTripForm({ ...body, departure_at: isoToLocal(body.departure_at), arrival_at: isoToLocal(body.arrival_at) });
  if (r.errors.length) throw E.validation(r.errors);
  const id = await admin.createTrip(r.value);
  sendCreated(res, { id }, 'Tạo chuyến thành công');
});

const apiUpdate = wrap(async (req, res) => {
  const body = { ...req.body };
  const r = parseTripForm({ ...body, departure_at: isoToLocal(body.departure_at), arrival_at: isoToLocal(body.arrival_at) });
  if (r.errors.length) throw E.validation(r.errors);
  await admin.updateTrip(Number(req.params.id), r.value);
  sendSuccess(res, { id: Number(req.params.id) }, 'Cập nhật chuyến thành công');
});

function isoToLocal(v) {
  if (typeof v !== 'string' || !/[Zz]|[+-]\d{2}:\d{2}$/.test(v)) return v;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? v : toInputLocal(d);
}

const apiStatus = wrap(async (req, res) => {
  const allowed = ['active', 'departed', 'completed', 'cancelled'];
  const to = req.body && req.body.status;
  if (!allowed.includes(to)) throw E.validation([{ field: 'status', message: 'Trạng thái chuyến không hợp lệ' }]);
  const r = await admin.changeStatus(Number(req.params.id), to, { reason: req.body && req.body.reason });
  sendSuccess(res, r, 'Cập nhật trạng thái thành công');
});

// Theo API.md, DELETE là hủy mềm để giữ lịch sử chuyến và đặt vé.
const apiCancel = wrap(async (req, res) => {
  const r = await admin.changeStatus(Number(req.params.id), 'cancelled', {
    reason: req.body && req.body.reason || 'Chuyến bị hủy bởi quản trị viên',
  });
  sendSuccess(res, r, 'Đã hủy chuyến');
});

module.exports = {
  indexPage, newPage, createAction, editPage, updateAction, showPage, statusAction,
<<<<<<< HEAD
  routeDefaults, busCheck, apiList, apiGet, apiCreate, apiUpdate, apiStatus, apiCancel, apiTripSchema, parseOrThrow, toIsoVn, base,
=======
  routeDefaults, busCheck, busOptions, apiList, apiGet, apiCreate, apiUpdate, apiStatus, apiCancel, apiTripSchema, parseOrThrow, toIsoVn, base,
>>>>>>> 440519b (Cap nhat source code moi)
};
