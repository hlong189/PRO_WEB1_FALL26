/* Đếm ngược giữ ghế; hết giờ thì tải lại trang chi tiết (server sẽ báo hết hạn). */
(function () {
  'use strict';
  var box = document.getElementById('bkTimer'), val = document.getElementById('bkTimerVal');
  if (!box || !val) return;
  var end = new Date(box.dataset.expires).getTime();
  var skew = Date.now() - parseInt(box.dataset.now, 10); // lệch đồng hồ client/server
  var done = false;
  function tick() {
    var left = Math.max(0, Math.round((end - (Date.now() - skew)) / 1000));
    var m = Math.floor(left / 60), s = left % 60;
    val.textContent = (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
    box.classList.toggle('bk-timer-low', left <= 60);
    if (left === 0 && !done) { done = true; setTimeout(function () { window.location.href = box.dataset.reload; }, 800); }
  }
  tick(); setInterval(tick, 1000);
})();
