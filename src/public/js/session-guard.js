/* Phát hiện đổi tài khoản ở tab khác (cookie phiên dùng chung giữa các tab của cùng một trình duyệt). */
(function () {
  'use strict';
  var me = document.currentScript, uid = Number(me && me.getAttribute('data-uid')) || 0, shown = false, busy = false;
  if (/^\/(login|register|forgot-password|reset-password)/.test(location.pathname)) return;
  function banner(u) {
    if (shown) return; shown = true;
    var d = document.createElement('div'); d.className = 'session-banner'; d.setAttribute('role', 'alert');
    var who = u ? 'tài khoản khác (' + (u.full_name || u.email) + ')' : 'trạng thái chưa đăng nhập';
    d.innerHTML = '<span></span><button type="button" class="btn btn-sm btn-light">Tải lại trang</button>';
    d.firstChild.textContent = 'Phiên đăng nhập trên trình duyệt đã chuyển sang ' + who + ' ở một tab khác. Dữ liệu trang này có thể không còn đúng.';
    d.lastChild.onclick = function () { location.href = u ? (u.role === 'admin' ? '/admin/dashboard' : u.role === 'staff' ? '/staff/trips' : '/') : '/'; };
    document.body.appendChild(d);
    document.querySelectorAll('form button[type=submit]').forEach(function (b) { b.disabled = true; });
  }
  function check() {
    if (shown || busy || document.hidden) return; busy = true;
    fetch('/api/v1/auth/me', { credentials: 'same-origin', headers: { Accept: 'application/json' } }).then(function (r) { return r.json(); }).then(function (j) {
      var u = j && j.data && j.data.user; if ((u ? Number(u.id) : 0) !== uid) banner(u);
    }).catch(function () {}).then(function () { busy = false; });
  }
  document.addEventListener('visibilitychange', check);
  window.addEventListener('focus', check);
  window.addEventListener('storage', function (e) { if (e.key === 'bt-session-change') check(); });
  setInterval(check, 30000);
})();
