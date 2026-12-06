/* Checkout: ẩn ô nhập hành khách 1 khi dùng thông tin người liên hệ. */
(function () {
  'use strict';
  var cb = document.getElementById('same_as_contact');
  if (!cb) return;
  var first = document.querySelector('.pax[data-first="1"] .pax-fields');
  function sync() { if (first) first.hidden = cb.checked; }
  cb.addEventListener('change', sync); sync();
})();
