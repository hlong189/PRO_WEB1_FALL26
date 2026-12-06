(function () {
  var btn = document.getElementById('cancel-confirm');
  if (!btn) return;
  var token = document.querySelector('meta[name="csrf-token"]').content;
  btn.addEventListener('click', function () {
    var body = {}; var p = document.getElementById('refund-percent').value; var r = document.getElementById('cancel-reason').value.trim();
    if (p !== '') body.refund_percent = Number(p); if (r) body.reason = r;
    btn.disabled = true;
    fetch('/api/v1/admin/bookings/' + btn.dataset.code + '/cancel', { method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var m = document.getElementById('cancel-msg');
        m.className = 'mt-3 alert alert-' + (j.success ? 'success' : 'danger');
        m.textContent = (j.success ? 'Thành công: đã hủy đơn, hoàn ' + j.data.refund_amount.toLocaleString('vi-VN') + '₫.' : 'Lỗi: ' + j.message);
        if (j.success) setTimeout(function () { location.reload(); }, 1200); else btn.disabled = false;
      });
  });
})();
