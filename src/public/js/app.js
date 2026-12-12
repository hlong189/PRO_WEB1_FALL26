(function (window) {
  'use strict';

  function debounce(callback, delay) {
    var timer;
    return function () {
      var context = this;
      var args = arguments;
      clearTimeout(timer);
      timer = setTimeout(function () { callback.apply(context, args); }, delay);
    };
  }

  async function api(url, options) {
    var path = String(url || '');
    if (path.charAt(0) === '/') path = path.indexOf('/api/') === 0 ? path : '/api/v1' + path;
    var response = await fetch(path, Object.assign({
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
    }, options || {}));
    var json;
    try { json = await response.json(); }
    catch (_) { json = { success: false, message: 'Máy chủ trả về dữ liệu không hợp lệ.' }; }
    return { ok: response.ok, status: response.status, json: json };
  }

  window.App = Object.assign(window.App || {}, { api: api, debounce: debounce });
})(window);
