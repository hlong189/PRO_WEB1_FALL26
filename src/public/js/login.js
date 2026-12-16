(function () {
  var err = document.getElementById('login-error');
<<<<<<< HEAD
=======
  var emailEl = document.getElementById('email'), passEl = document.getElementById('password');
  /* 1) Sau khi xác thực email: điền sẵn email (và mật khẩu vừa đăng ký, lưu tạm tối đa 24 giờ trong trình duyệt này) */
  try {
    var q = new URLSearchParams(location.search), qe = (q.get('email') || '').toLowerCase();
    if (qe) emailEl.value = qe;
    var pre = JSON.parse(localStorage.getItem('bt-prefill') || 'null');
    if (pre && Date.now() - pre.t > 864e5) { localStorage.removeItem('bt-prefill'); pre = null; }
    if (pre && q.get('verified') && (!qe || pre.email === qe)) {
      emailEl.value = pre.email; passEl.value = pre.password;
      var n = document.getElementById('prefill-note'); if (n) n.classList.remove('d-none');
    }
  } catch (e) {}
  /* 2) Đang đăng nhập tài khoản khác ở tab khác -> cảnh báo */
  fetch('/api/v1/auth/me', { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) {
    var u = j && j.data && j.data.user; var w = document.getElementById('already-note');
    if (u && w) { w.querySelector('[data-who]').textContent = (u.full_name || u.email) + ' (' + u.email + ')'; w.classList.remove('d-none'); }
  }).catch(function () {});
>>>>>>> 440519b (Cap nhat source code moi)
  function csrf() { return fetch('/api/v1/csrf-token').then(function (r) { return r.json(); }).then(function (j) { return j.data.csrf_token; }); }
  document.getElementById('login-btn').addEventListener('click', function () {
    csrf().then(function (t) {
      return fetch('/api/v1/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': t },
        body: JSON.stringify({ email: document.getElementById('email').value, password: document.getElementById('password').value }) });
    }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j.success) {
        err.textContent = j.message; err.classList.remove('d-none');
        if (/xác thực email/i.test(j.message)) {
          var a = document.createElement('a'); a.href = '#'; a.className = 'ms-2'; a.textContent = 'Gửi lại thư xác thực';
          a.addEventListener('click', function (ev) { ev.preventDefault();
            csrf().then(function (t) { return fetch('/api/v1/auth/resend-verification', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': t }, body: JSON.stringify({ email: document.getElementById('email').value }) }); })
              .then(function (r) { return r.json(); }).then(function (k) { err.className = 'alert alert-success'; err.textContent = k.message; });
          });
          err.appendChild(a);
        }
        return;
      }
<<<<<<< HEAD
=======
      try { localStorage.removeItem('bt-prefill'); localStorage.setItem('bt-session-change', String(Date.now())); } catch (e) {}
>>>>>>> 440519b (Cap nhat source code moi)
      var role = j.data.user.role; window.location.href = role === 'admin' ? '/admin/dashboard' : role === 'staff' ? '/staff/trips' : '/';
    });
  });
})();
