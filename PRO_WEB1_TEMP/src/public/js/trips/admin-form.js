/* Form tạo/sửa chuyến: gợi ý điểm theo tuyến, tự tính giờ đến, kiểm tra xung đột xe, tóm tắt trực tiếp. */
(function () {
  'use strict';
  var data = JSON.parse(document.getElementById('tripFormData').textContent);
  var $ = function (id) { return document.getElementById(id); };
  var form = $('tripForm'), route = $('route_id'), dep = $('departure_at'), arr = $('arrival_at'), bus = $('bus_id'), price = $('base_price');
  var body = $('stopsBody'), save = $('saveBtn');
  var locked = !!data.locked;
  var ROLES = [['pickup', 'Điểm đón'], ['rest', 'Dừng nghỉ'], ['dropoff', 'Điểm trả']];
  var stopOffsets = []; // phút so với giờ khởi hành, theo từng dòng (nếu đến từ gợi ý tuyến)
  var arrTouched = !data.isNew;

  function pad(n) { return String(n).padStart(2, '0'); }
  function toLocal(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function parseLocal(s) { if (!s) return null; var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(s); return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : null; }
  function fmtMin(m) { var h = Math.floor(m / 60), r = m % 60; return h && r ? h + ' giờ ' + r + ' phút' : h ? h + ' giờ' : r + ' phút'; }
  function fmtMoney(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' đ'; }
  function fmtVN(d) { return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' · ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }

  /* ---------- Dòng điểm dừng ---------- */
  var groups = {};
  data.stopOptions.forEach(function (s) { (groups[s.station_name] = groups[s.station_name] || []).push(s); });
  function stopSelect(val) {
    var sel = document.createElement('select'); sel.className = 'form-select'; sel.setAttribute('aria-label', 'Địa điểm');
    var o0 = document.createElement('option'); o0.value = ''; o0.textContent = '— Chọn điểm —'; sel.appendChild(o0);
    Object.keys(groups).forEach(function (g) {
      var og = document.createElement('optgroup'); og.label = g;
      groups[g].forEach(function (s) { var o = document.createElement('option'); o.value = s.id; o.textContent = s.name; if (String(s.id) === String(val)) o.selected = true; og.appendChild(o); });
      sel.appendChild(og);
    });
    return sel;
  }
  function addRow(row, offset) {
    row = row || { stop_type: 'rest' };
    var tr = document.createElement('tr');
    var td0 = document.createElement('td'); td0.className = 'text-nowrap';
    var up = btn('arrow-up', 'Chuyển lên'), down = btn('arrow-down', 'Chuyển xuống'), num = document.createElement('span'); num.className = 'stop-num ms-1 me-1'; num.dataset.num = '1';
    td0.appendChild(num);
    if (!locked) { td0.appendChild(up); td0.appendChild(down); }
    var td1 = document.createElement('td'); var sel = stopSelect(row.stop_id); sel.dataset.f = 'stop_id'; td1.appendChild(sel);
    var td2 = document.createElement('td'); var tm = document.createElement('input'); tm.type = 'datetime-local'; tm.className = 'form-control'; tm.value = row.scheduled_at || ''; tm.dataset.f = 'scheduled_at'; tm.setAttribute('aria-label', 'Thời gian'); td2.appendChild(tm);
    var td3 = document.createElement('td'); var rs = document.createElement('select'); rs.className = 'form-select'; rs.dataset.f = 'stop_type'; rs.setAttribute('aria-label', 'Vai trò');
    ROLES.forEach(function (r) { var o = document.createElement('option'); o.value = r[0]; o.textContent = r[1]; if (r[0] === row.stop_type) o.selected = true; rs.appendChild(o); }); td3.appendChild(rs);
    var td4 = document.createElement('td'); var rm = document.createElement('input'); rm.type = 'number'; rm.min = 5; rm.max = 120; rm.className = 'form-control'; rm.value = row.rest_minutes || ''; rm.dataset.f = 'rest_minutes'; rm.setAttribute('aria-label', 'Phút nghỉ'); td4.appendChild(rm);
    var td5 = document.createElement('td'); var del = btn('trash-2', 'Xóa điểm'); del.classList.add('text-danger'); if (!locked) td5.appendChild(del);
    [td0, td1, td2, td3, td4, td5].forEach(function (t) { tr.appendChild(t); });
    tr._offset = offset === undefined ? null : offset;
    function syncRole() { rm.disabled = rs.value !== 'rest'; if (rm.disabled) rm.value = ''; else if (!rm.value) rm.value = 15; }
    rs.addEventListener('change', function () { syncRole(); refresh(); });
    syncRole();
    if (locked) tr.querySelectorAll('select,input').forEach(function (i) { i.disabled = true; });
    up.addEventListener('click', function () { var p = tr.previousElementSibling; if (p) body.insertBefore(tr, p); renumber(); refresh(); });
    down.addEventListener('click', function () { var n = tr.nextElementSibling; if (n) body.insertBefore(n, tr); renumber(); refresh(); });
    del.addEventListener('click', function () { tr.remove(); renumber(); refresh(); });
    body.appendChild(tr); renumber();
  }
  function btn(icon, label) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'icon-btn dark'; b.setAttribute('aria-label', label); b.title = label;
    b.innerHTML = '<svg class="icon" width="18" height="18" aria-hidden="true"><use href="/vendor/lucide/sprite.svg#' + icon + '"></use></svg>'; return b;
  }
  function renumber() {
    var rows = body.querySelectorAll('tr');
    rows.forEach(function (tr, i) {
      tr.querySelector('[data-num]').textContent = pad(i + 1);
      tr.querySelectorAll('[data-f]').forEach(function (el) { el.name = 'stops[' + i + '][' + el.dataset.f + ']'; });
    });
    $('stopsEmpty').hidden = rows.length > 0;
  }
  $('addStop') && $('addStop').addEventListener('click', function () { addRow({ stop_type: 'rest' }); refresh(); });

  /* ---------- Gợi ý theo tuyến ---------- */
  async function applyRoute(replaceStops) {
    var id = route.value; if (!id) return;
    var mins = data.durationByRoute[id];
    if (mins && dep.value && (!arrTouched || !arr.value)) { var d = parseLocal(dep.value); if (d) arr.value = toLocal(new Date(d.getTime() + mins * 60000)); }
    if (!replaceStops) { refresh(); return; }
    try {
      var r = await App.api('/admin/trips/route-defaults?route_id=' + encodeURIComponent(id));
      if (!r.ok) throw new Error();
      body.textContent = '';
      var d0 = parseLocal(dep.value);
      (r.json.data.stops || []).forEach(function (s) {
        var t = d0 && s.offset_minutes !== null ? toLocal(new Date(d0.getTime() + s.offset_minutes * 60000)) : '';
        addRow({ stop_id: s.stop_id, stop_type: s.stop_type, scheduled_at: t, rest_minutes: s.rest_minutes }, s.offset_minutes);
      });
      renumber();
    } catch (e) { App.toast('Không tải được gợi ý điểm dừng cho tuyến này.', 'danger'); }
    refresh();
  }
  if (!locked) {
    route.addEventListener('change', function () { arrTouched = false; applyRoute(true); });
    dep.addEventListener('change', function () {
      var d = parseLocal(dep.value);
      if (d && route.value && data.durationByRoute[route.value] && !arrTouched) arr.value = toLocal(new Date(d.getTime() + data.durationByRoute[route.value] * 60000));
      if (d) body.querySelectorAll('tr').forEach(function (tr) { if (tr._offset !== null && tr._offset !== undefined) tr.querySelector('[data-f=scheduled_at]').value = toLocal(new Date(d.getTime() + tr._offset * 60000)); });
      refresh(); checkBus();
    });
    arr.addEventListener('change', function () { arrTouched = true; refresh(); checkBus(); });
  }

  /* ---------- Kiểm tra xung đột xe ---------- */
  var busStatus = $('busStatus'), seq = 0;
  function setBus(ok, html) {
    busStatus.textContent = '';
    if (html === null) return;
    var d = document.createElement('div'); d.className = ok ? 'ok-text' : 'err-text';
    d.innerHTML = '<svg class="icon" width="16" height="16" aria-hidden="true"><use href="/vendor/lucide/sprite.svg#' + (ok ? 'check' : 'triangle-alert') + '"></use></svg>';
    var s = document.createElement('span'); s.textContent = html; d.appendChild(s); busStatus.appendChild(d);
    bus.classList.toggle('is-bad', !ok);
  }
  var checkBus = (App.debounce || function (f) { return f; })(async function () {
    if (locked || !bus.value || !dep.value || !arr.value) { setBus(true, null); return; }
    var my = ++seq;
<<<<<<< HEAD
    var q = new URLSearchParams({ bus_id: bus.value, departure_at: dep.value, arrival_at: arr.value, exclude: data.excludeId || 0 });
=======
    var q = new URLSearchParams({ route_id: route.value || '', bus_id: bus.value, departure_at: dep.value, arrival_at: arr.value, exclude: data.excludeId || 0 });
>>>>>>> 440519b (Cap nhat source code moi)
    try {
      var r = await App.api('/admin/trips/bus-check?' + q.toString());
      if (my !== seq || !r.ok || !r.json.data.checked) return;
      var x = r.json.data;
<<<<<<< HEAD
=======
      if (x.problems && x.problems.length && !x.conflicts.length) { setBus(false, x.problems[0]); if (save) save.disabled = true; return; }
>>>>>>> 440519b (Cap nhat source code moi)
      if (x.available) { setBus(true, 'Xe khả dụng trong khoảng thời gian đã chọn.'); if (save && !document.getElementById('conflictCard')) save.disabled = false; }
      else { var c = x.conflicts[0]; setBus(false, 'Trùng lịch ' + c.departure_at.slice(8, 10) + '/' + c.departure_at.slice(5, 7) + ', ' + c.departure_at.slice(11) + ' – ' + c.arrival_at.slice(8, 10) + '/' + c.arrival_at.slice(5, 7) + ', ' + c.arrival_at.slice(11) + ' · Chuyến ' + c.trip_code + (x.alternatives.length ? ' · Xe khả dụng: ' + x.alternatives.map(function (b) { return b.license_plate; }).join(', ') : '')); }
    } catch (e) { /* bỏ qua: server vẫn kiểm tra khi lưu */ }
  }, 300);
<<<<<<< HEAD
=======
  /* Đánh dấu các xe không phù hợp ngay trong ô chọn (khác tỉnh, trùng lịch, thiếu thời gian nghỉ) */
  var busLabels = {}; Array.prototype.forEach.call(bus ? bus.options : [], function (o) { busLabels[o.value] = o.textContent; });
  var optSeq = 0;
  var loadBusOptions = (App.debounce || function (f) { return f; })(async function () {
    if (locked || !bus || !route.value || !dep.value || !arr.value) return;
    var my = ++optSeq;
    var q = new URLSearchParams({ route_id: route.value, departure_at: dep.value, arrival_at: arr.value, exclude: data.excludeId || 0 });
    try {
      var r = await App.api('/admin/trips/bus-options?' + q.toString());
      if (my !== optSeq || !r.ok || !r.json.data.checked) return;
      var m = r.json.data.buses, okCount = 0;
      Array.prototype.forEach.call(bus.options, function (o) {
        if (!o.value) return;
        var pr = m[o.value] || [];
        o.disabled = pr.length > 0 && String(o.value) !== String(bus.value);
        o.textContent = busLabels[o.value] + (pr.length ? '  ✕ ' + pr[0] : '  ✓ Phù hợp');
        if (!pr.length) okCount++;
      });
      var hint = $('busHint'); if (hint) hint.textContent = okCount ? okCount + ' xe phù hợp với tuyến và giờ đã chọn.' : 'Không có xe nào phù hợp. Hãy đổi giờ khởi hành hoặc tuyến.';
    } catch (e) { /* bỏ qua */ }
  }, 300);
  [route, dep, arr].forEach(function (el) { el && ['change', 'input'].forEach(function (ev) { el.addEventListener(ev, loadBusOptions); }); });
  loadBusOptions();
>>>>>>> 440519b (Cap nhat source code moi)
  bus && bus.addEventListener('change', function () { var cc = $('conflictCard'); if (cc) { cc.hidden = true; } if (save) save.disabled = false; var fm = $('footMsg'); if (fm && cc) { fm.textContent = ''; fm.className = 'text-muted-2'; } refresh(); checkBus(); });
  document.querySelectorAll('[data-pick-bus]').forEach(function (b) { b.addEventListener('click', function () { bus.value = b.dataset.pickBus; bus.dispatchEvent(new Event('change')); bus.focus(); }); });

  /* ---------- Tóm tắt + checklist ---------- */
  function refresh() {
    var set = function (k, v) { var el = document.querySelector('[data-sum=' + k + ']'); if (el) el.textContent = v; };
    var rOpt = route.options[route.selectedIndex]; set('route', route.value && rOpt ? rOpt.textContent : '—');
    var d = parseLocal(dep.value), a = parseLocal(arr.value);
    set('time', d ? fmtVN(d).replace(' · ', ' · ') : '—');
    var dur = $('durationHint').querySelector('[data-duration]'); dur.textContent = d && a && a > d ? fmtMin(Math.round((a - d) / 60000)) : '—';
    var info = data.busInfo[bus.value]; set('plate', info ? info.plate : '—'); set('seats', info ? info.seats + (info.type === 'sleeper' ? ' giường' : info.type === 'limousine' ? ' phòng' : ' chỗ') : '—');
    var rows = body.querySelectorAll('tr'); set('stops', rows.length + ' địa điểm');
    set('staff', form.querySelectorAll('input[name=staff_ids]:checked').length + ' người');
    var pv = parseInt(String(price.value).replace(/\D/g, ''), 10); set('price', isNaN(pv) ? '—' : fmtMoney(pv));
    var types = Array.prototype.map.call(rows, function (tr) { return tr.querySelector('[data-f=stop_type]').value; });
    var firstP = types.indexOf('pickup'), lastD = types.lastIndexOf('dropoff');
    var checks = { route: !!(route.value && bus.value), future: !!(d && d.getTime() > Date.now()), stops: firstP >= 0 && lastD >= 0 && firstP < lastD, price: !isNaN(pv) && pv > 0 };
    Object.keys(checks).forEach(function (k) {
      var li = document.querySelector('[data-check=' + k + ']'); if (!li) return;
      var s = li.querySelector('span'); s.className = checks[k] ? 'ok' : 'no';
      s.querySelector('use').setAttribute('href', '/vendor/lucide/sprite.svg#' + (checks[k] ? 'check' : 'circle'));
    });
  }
  [bus, price, dep, arr].forEach(function (el) { el && el.addEventListener('input', refresh); });
  form.querySelectorAll('input[name=staff_ids]').forEach(function (c) { c.addEventListener('change', refresh); });
  body.addEventListener('change', refresh);
  price.addEventListener('blur', function () { var v = parseInt(String(price.value).replace(/\D/g, ''), 10); if (!isNaN(v)) price.value = String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); });

  /* ---------- Khởi tạo ---------- */
  (data.stopRows || []).forEach(function (s) { addRow(s); });
  if (data.isNew && route.value && !body.children.length) applyRoute(true);
  renumber(); refresh();
  form.addEventListener('submit', function () { price.value = String(price.value).replace(/\D/g, ''); });
  checkBus();
})();
