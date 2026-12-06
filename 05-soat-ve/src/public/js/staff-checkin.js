(function () {
  var box = document.getElementById('checkin-box');
  if (!box) return;
  var tripId = Number(box.dataset.tripId);
  var input = document.getElementById('ticket-code');
  var result = document.getElementById('checkin-result');
  var token = document.querySelector('meta[name="csrf-token"]').content;

  function show(kind, text) {
    // kind: success | danger | warning — luôn kèm chữ, không chỉ dùng màu (DESIGN 6.4)
    var label = { success: 'Thành công: ', danger: 'Không hợp lệ: ', warning: 'Lưu ý: ' }[kind];
    result.innerHTML = '';
    var d = document.createElement('div');
    d.className = 'alert alert-' + kind + ' mb-0';
    d.textContent = label + text;
    result.appendChild(d);
  }
  function bump(id, delta) { var el = document.getElementById(id); el.textContent = Number(el.textContent) + delta; }

  function submit() {
    var value = input.value.trim();
    if (!value) { show('warning', 'Vui lòng nhập mã vé hoặc quét mã QR.'); return; }
    var body = { trip_id: tripId };
    if (/^[A-HJ-NP-Z2-9]{8}-\d{2}$/i.test(value)) body.ticket_code = value.toUpperCase(); else body.qr_payload = value;
    var btn = document.getElementById('checkin-btn'); btn.disabled = true; btn.textContent = 'Đang xử lý...';
    fetch('/api/v1/check-ins', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j.success) {
          show('success', j.data.passenger_name + ' – ghế ' + j.data.seat_number + ' đã check-in.');
          var row = document.querySelector('tr[data-ticket="' + j.data.ticket_code + '"] .status-cell');
          if (row) row.innerHTML = '<span class="badge-status badge-info">Đã check-in</span>';
          bump('stat-checked', 1); bump('stat-remaining', -1); input.value = '';
        } else {
          show(j.code === 'TICKET_ALREADY_CHECKED_IN' ? 'warning' : 'danger', j.message);
        }
      })
      .catch(function () { show('danger', 'Không kết nối được máy chủ, vui lòng thử lại.'); })
      .finally(function () { btn.disabled = false; btn.textContent = 'Check-in'; input.focus(); });
  }
  document.getElementById('checkin-btn').addEventListener('click', submit);
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
})();
