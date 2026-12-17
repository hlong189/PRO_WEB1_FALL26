/* Sơ đồ chọn ghế: tải, vẽ, chọn tối đa N ghế, poll 5 giây. Không dùng inline script (CSP). */
(function () {
  'use strict';
  var root = document.getElementById('seatPicker');
  if (!root) return;
  var API = root.dataset.api, HOLD_API = root.dataset.holdApi, RELEASE_API = root.dataset.releaseApi;
  var MAX = parseInt(root.dataset.max, 10) || 5, PRICE = parseInt(root.dataset.price, 10) || 0;
  var CHECKOUT = root.dataset.checkout, TRIP = root.dataset.tripId;
  var $ = function (id) { return document.getElementById(id); };
  var floorsEl = $('spFloors'), loadingEl = $('spLoading'), errorEl = $('spError'), alertEl = $('spAlert');
  var liveText = $('spLiveText'), liveEl = $('spLive');
  var selected = new Map(); // trip_seat_id -> seat_number
  var seatsById = {};
  var rendered = false, timer = null, lastOk = 0, holdToken = null, holdExpires = 0, holdBusy = false;

  async function postJson(url, body) {
    var response = await fetch(url, {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-CSRF-Token': root.dataset.csrf },
      body: JSON.stringify(body || {})
    });
    var json = await response.json();
    if (!response.ok || !json.success) throw new Error(json.message || 'Không thể giữ ghế. Vui lòng thử lại.');
    return json.data;
  }

  var money = function (n) { return new Intl.NumberFormat('vi-VN').format(n) + ' đ'; };
  var SVG = 'http://www.w3.org/2000/svg';
  function icon(name, size) {
    var s = document.createElementNS(SVG, 'svg'); s.setAttribute('class', 'icon'); s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('aria-hidden', 'true');
    var u = document.createElementNS(SVG, 'use'); u.setAttribute('href', '/vendor/lucide/sprite.svg#' + name); s.appendChild(u); return s;
  }
  var STATUS_ICON = { selected: 'check', held: 'clock', booked: 'x', unavailable: 'lock' };
  var STATUS_LABEL = { available: 'còn trống', selected: 'bạn đang chọn', held: 'đang được người khác giữ', booked: 'đã đặt', unavailable: 'không bán' };

  function showAlert(msg) { alertEl.textContent = msg; alertEl.hidden = !msg; }

  function render(data) {
    var floors = {};
    data.seats.forEach(function (s) { (floors[s.floor] = floors[s.floor] || []).push(s); seatsById[s.trip_seat_id] = s; });
    var keys = Object.keys(floors).sort();
    floorsEl.textContent = '';
    floorsEl.classList.toggle('two-floors', keys.length > 1);
    keys.forEach(function (f) {
      var list = floors[f];
      var cols = Math.max.apply(null, list.map(function (s) { return s.col_no || 1; }));
      var box = document.createElement('section'); box.className = 'sp-floor';
      var h = document.createElement('h4'); h.textContent = keys.length > 1 ? (f === '1' ? 'Tầng dưới' : 'Tầng trên') : 'Sơ đồ ghế';
      var sub = document.createElement('div'); sub.className = 'sp-floor-sub'; sub.textContent = f === '1' ? 'Tài xế · Phía đầu xe ↑' : 'Phía đầu xe ↑';
      var grid = document.createElement('div'); grid.className = 'sp-grid'; grid.style.gridTemplateColumns = 'repeat(' + cols + ', minmax(0, 1fr))';
      list.forEach(function (s, i) {
        var b = document.createElement('button'); b.type = 'button'; b.dataset.id = s.trip_seat_id;
        b.style.gridRow = s.row_no || Math.floor(i / cols) + 1; b.style.gridColumn = s.col_no || (i % cols) + 1;
        b.addEventListener('click', function () { toggle(s.trip_seat_id); });
        grid.appendChild(b);
      });
      box.appendChild(h); box.appendChild(sub); box.appendChild(grid); floorsEl.appendChild(box);
    });
    rendered = true;
  }

  function paint(data) {
    var lost = [];
    data.seats.forEach(function (s) { seatsById[s.trip_seat_id] = s; });
    selected.forEach(function (num, id) {
      var status = seatsById[id] && seatsById[id].status;
      if (!seatsById[id] || (status !== 'available' && !(status === 'held' && holdToken))) { lost.push(num); selected.delete(id); }
    });
    if (lost.length) showAlert('Ghế ' + lost.join(', ') + ' vừa được người khác giữ hoặc đặt. Vui lòng chọn ghế khác.'); else if (!alertEl.dataset.sticky) showAlert('');
    floorsEl.querySelectorAll('button[data-id]').forEach(function (b) {
      var s = seatsById[b.dataset.id]; if (!s) return;
      var st = selected.has(s.trip_seat_id) ? 'selected' : s.status;
      var disabled = st !== 'available' && st !== 'selected';
      b.className = 'seat seat-' + st;
      b.disabled = disabled;
      b.setAttribute('aria-pressed', st === 'selected' ? 'true' : 'false');
      b.setAttribute('aria-label', 'Ghế ' + s.seat_number + ', ' + STATUS_LABEL[st]);
      b.textContent = '';
      var n = document.createElement('span'); n.className = 'seat-no'; n.textContent = s.seat_number; b.appendChild(n);
      var ic = document.createElement('span'); ic.className = 'seat-ic';
      if (STATUS_ICON[st]) ic.appendChild(icon(STATUS_ICON[st], 14)); else ic.textContent = '–';
      b.appendChild(ic);
    });
    summary();
  }

  function toggle(id) {
    var s = seatsById[id]; if (!s || holdBusy) return;
    alertEl.dataset.sticky = '';
    var before = new Map(selected);
    if (selected.has(id)) selected.delete(id);
    else {
      if (s.status !== 'available') return;
      if (selected.size >= MAX) { showAlert('Chỉ được chọn tối đa ' + MAX + ' ghế mỗi đơn.'); alertEl.dataset.sticky = '1'; return; }
      selected.set(id, s.seat_number); showAlert('');
    }
    paint({ seats: Object.keys(seatsById).map(function (k) { return seatsById[k]; }) });
    saveHold(before);
  }

  async function saveHold(before) {
    var ids = Array.from(selected.keys());
    holdBusy = true;
    $('spNext').classList.add('disabled'); $('spNext').setAttribute('aria-disabled', 'true');
    try {
      if (ids.length) {
        var held = await postJson(HOLD_API, { seat_ids: ids });
        holdToken = held.hold_token;
        holdExpires = new Date(held.expires_at).getTime();
        $('spHoldState').textContent = 'Ghế đang được giữ';
        $('spHoldHelp').textContent = 'Tiếp tục nhập thông tin và đặt vé trước khi hết thời gian giữ.';
      } else {
        if (holdToken) await postJson(RELEASE_API, {});
        holdToken = null; holdExpires = 0;
        $('spHoldState').textContent = 'Ghế chưa được giữ';
        $('spHoldHelp').textContent = 'Chọn ghế để giữ tạm thời trong ' + (parseInt(root.dataset.hold, 10) || 10) + ' phút.';
      }
    } catch (error) {
      selected = before;
      showAlert(error.message || 'Không thể giữ ghế. Vui lòng chọn lại.');
      if (!selected.size) { holdToken = null; holdExpires = 0; }
    } finally {
      holdBusy = false;
      paint({ seats: Object.keys(seatsById).map(function (k) { return seatsById[k]; }) });
      if (selected.size) { $('spNext').classList.remove('disabled'); $('spNext').removeAttribute('aria-disabled'); $('spNext').removeAttribute('tabindex'); }
    }
  }

  function summary() {
    var ids = Array.from(selected.keys());
    var nums = ids.map(function (i) { return seatsById[i]; }).sort(function (a, b) { return a.floor - b.floor || a.row_no - b.row_no || a.col_no - b.col_no; });
    $('spSeats').textContent = nums.length ? nums.map(function (s) { return s.seat_number; }).join(', ') : '—';
    $('spUnit').textContent = nums.length ? nums.length + ' × ' + money(PRICE) : money(PRICE);
    $('spTotal').textContent = money(PRICE * nums.length);
    var next = $('spNext');
    if (nums.length && holdToken && holdExpires > Date.now()) {
      next.href = CHECKOUT + '?trip=' + TRIP + '&seats=' + nums.map(function (s) { return s.trip_seat_id; }).join(',');
      next.textContent = 'Tiếp tục · Nhập thông tin'; next.classList.remove('disabled'); next.removeAttribute('aria-disabled'); next.removeAttribute('tabindex');
    } else if (nums.length) {
      next.href = '#'; next.textContent = holdBusy ? 'Đang giữ ghế…' : 'Đang giữ ghế…'; next.classList.add('disabled'); next.setAttribute('aria-disabled', 'true'); next.tabIndex = -1;
    } else {
      next.href = '#'; next.textContent = 'Chưa chọn ghế · Chưa khả dụng'; next.classList.add('disabled'); next.setAttribute('aria-disabled', 'true'); next.tabIndex = -1;
    }
  }

  $('spNext').addEventListener('click', function (e) { if (this.classList.contains('disabled')) e.preventDefault(); });

  function setLive(ok) {
    liveEl.classList.toggle('sp-live-bad', !ok);
    liveText.textContent = ok ? 'Đã cập nhật vừa xong' : 'Mất kết nối · đang thử lại';
  }

  async function load() {
    try {
      var r = await App.api(API);
      if (!r.ok || !r.json.data) throw new Error('bad');
      var d = r.json.data;
      if (!rendered) { render(d); loadingEl.hidden = true; errorEl.hidden = true; floorsEl.hidden = false; }
      if (holdToken && holdExpires <= Date.now()) {
        selected.clear(); holdToken = null; holdExpires = 0;
        $('spHoldState').textContent = 'Đã hết thời gian giữ ghế';
        $('spHoldHelp').textContent = 'Vui lòng chọn lại các ghế còn trống.';
        showAlert('Thời gian giữ ghế đã hết. Vui lòng chọn lại ghế.');
      }
      paint(d); lastOk = Date.now(); setLive(true);
      if (!d.bookable) { showAlert('Chuyến này không còn nhận đặt vé.'); }
    } catch (e) {
      if (!rendered) { loadingEl.hidden = true; errorEl.hidden = false; }
      setLive(false);
    }
  }

  function loop() { clearTimeout(timer); timer = setTimeout(function () { if (!document.hidden) load().then(loop); else loop(); }, 5000); }
  $('spRetry').addEventListener('click', function () { errorEl.hidden = true; loadingEl.hidden = false; load(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - lastOk > 5000) load(); });
  load().then(loop);
})();
