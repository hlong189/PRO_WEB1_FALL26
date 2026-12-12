(function () {
  var err = document.getElementById('login-error');
  function csrf() { return fetch('/api/v1/csrf-token').then(function (r) { return r.json(); }).then(function (j) { return j.data.csrf_token; }); }
  document.getElementById('login-btn').addEventListener('click', function () {
    csrf().then(function (t) {
      return fetch('/api/v1/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': t },
        body: JSON.stringify({ email: document.getElementById('email').value, password: document.getElementById('password').value }) });
    }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j.success) { err.textContent = j.message; err.classList.remove('d-none'); return; }
      var role = j.data.user.role; window.location.href = role === 'admin' ? '/admin/dashboard' : role === 'staff' ? '/staff/trips' : '/';
    });
  });
})();
