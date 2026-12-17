(function () {
  var cb = document.getElementById('cancelConfirm'), btn = document.getElementById('cancelSubmit');
  if (cb && btn) cb.addEventListener('change', function () { btn.disabled = !cb.checked; });
})();
