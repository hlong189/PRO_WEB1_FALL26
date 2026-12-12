/* Trang tìm chuyến: autocomplete, bộ lọc AJAX (giữ URL), trạng thái tải/lỗi. */
(function () {
  'use strict';
  var API = '/api/v1/locations/suggest';

  /* ---------- Autocomplete ---------- */
  function initAutocomplete(box) {
    var input = box.querySelector('input[type=text]');
    var ref = box.querySelector('input[type=hidden]');
    var list = box.querySelector('.autocomplete-list');
    var clear = box.querySelector('[data-clear]');
    var err = box.querySelector('.field-error');
    var items = [], active = -1, token = 0;

    function syncClear() { if (clear) clear.hidden = !input.value; }
    function close() { list.hidden = true; input.setAttribute('aria-expanded', 'false'); active = -1; }
    function clearErr() { if (err) err.textContent = ''; box.querySelector('.input-icon').classList.remove('is-invalid'); }
    function choose(it) { input.value = it.label; ref.value = it.ref; syncClear(); clearErr(); close(); input.dispatchEvent(new Event('picked', { bubbles: true })); }

    function render(data, q) {
      list.textContent = '';
      items = data;
      if (!data.length) {
        var e = document.createElement('li'); e.className = 'autocomplete-empty'; e.textContent = q ? 'Không có địa điểm phù hợp. Thử nhập "Đà Lạt" hoặc tên bến xe.' : 'Chưa có gợi ý.'; list.appendChild(e);
      } else {
        var head = document.createElement('li'); head.className = 'autocomplete-head'; head.setAttribute('role', 'presentation'); head.textContent = 'Địa điểm phù hợp'; list.appendChild(head);
        data.forEach(function (it, i) {
          var li = document.createElement('li'); li.className = 'autocomplete-item'; li.setAttribute('role', 'option'); li.id = input.id + '-opt-' + i;
          li.setAttribute('aria-selected', 'false');
          var wrap = document.createElement('div');
          var a = document.createElement('div'); a.className = 'ac-label'; a.textContent = it.label;
          var b = document.createElement('div'); b.className = 'ac-sub'; b.textContent = it.sub || '';
          wrap.appendChild(a); wrap.appendChild(b); li.appendChild(wrap);
          li.addEventListener('mousedown', function (ev) { ev.preventDefault(); choose(it); });
          list.appendChild(li);
        });
      }
      list.hidden = false; input.setAttribute('aria-expanded', 'true');
    }

    var fetchSuggest = (window.App ? App.debounce : function (f) { return f; })(async function () {
      var q = input.value.trim(); var my = ++token;
      try {
        var res = await fetch(API + '?q=' + encodeURIComponent(q), { headers: { Accept: 'application/json' } });
        var json = await res.json();
        if (my !== token) return;
        render((json.data && json.data.items) || [], q);
      } catch (e) { if (my === token) { list.textContent = ''; var li = document.createElement('li'); li.className = 'autocomplete-empty'; li.textContent = 'Không tải được gợi ý. Bạn vẫn có thể nhập tên và bấm Tìm chuyến.'; list.appendChild(li); list.hidden = false; } }
    }, 200);

    input.addEventListener('input', function () { ref.value = ''; syncClear(); clearErr(); fetchSuggest(); });
    input.addEventListener('focus', function () { fetchSuggest(); });
    input.addEventListener('blur', function () { setTimeout(close, 120); });
    input.addEventListener('keydown', function (e) {
      var opts = list.querySelectorAll('[role=option]');
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (list.hidden) { fetchSuggest(); return; }
        e.preventDefault();
        active = (active + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % (opts.length || 1);
        opts.forEach(function (o, i) { o.setAttribute('aria-selected', i === active ? 'true' : 'false'); if (i === active) { input.setAttribute('aria-activedescendant', o.id); o.scrollIntoView({ block: 'nearest' }); } });
      } else if (e.key === 'Enter' && !list.hidden && active >= 0) { e.preventDefault(); choose(items[active]); }
      else if (e.key === 'Escape') close();
    });
    if (clear) clear.addEventListener('click', function () { input.value = ''; ref.value = ''; syncClear(); input.focus(); });
    syncClear();
  }
  document.querySelectorAll('[data-autocomplete]').forEach(initAutocomplete);

  /* ---------- Form tìm: kiểm tra trước khi gửi ---------- */
  var form = document.getElementById('searchForm');
  if (form) {
    form.addEventListener('submit', function (e) {
      var bad = false;
      ['from', 'to'].forEach(function (n) {
        var inp = form.elements[n]; var box = inp.closest('.autocomplete'); var err = box.querySelector('.field-error');
        if (!inp.value.trim()) { err.textContent = n === 'from' ? 'Vui lòng chọn điểm đi' : 'Vui lòng chọn điểm đến'; box.querySelector('.input-icon').classList.add('is-invalid'); bad = true; }
      });
      var f = form.elements.from, t = form.elements.to;
      if (!bad && f.value.trim() && f.value.trim() === t.value.trim()) { t.closest('.autocomplete').querySelector('.field-error').textContent = 'Điểm đến phải khác điểm đi'; bad = true; }
      if (bad) { e.preventDefault(); var b = document.getElementById('searchBtn'); if (b) b.disabled = false; }
    });
    var d = form.elements.date; if (d && !d.value) d.value = d.min;
  }

  /* ---------- Bộ lọc AJAX ---------- */
  var filterForm = document.getElementById('filterForm');
  var results = document.getElementById('results');
  if (!filterForm || !results) return;

  function currentQuery() {
    var fd = new FormData(filterForm); var p = new URLSearchParams();
    fd.forEach(function (v, k) { if (v !== '') p.append(k, v); });
    var sort = document.getElementById('sortSelect'); if (sort && sort.value && !p.has('sort')) p.set('sort', sort.value);
    return p;
  }
  var lastQuery = '';
  async function load(qs, push) {
    lastQuery = qs;
    results.setAttribute('aria-busy', 'true');
    var h = results.querySelector('.results-head');
    results.textContent = '';
    var tpl = document.getElementById('skeletonTpl');
    for (var i = 0; i < 3; i++) results.appendChild(tpl.content.cloneNode(true));
    try {
      var res = await fetch(results.dataset.endpoint + '?' + qs, { headers: { 'X-Requested-With': 'fetch' }, credentials: 'same-origin' });
      if (!res.ok) throw new Error('http ' + res.status);
      results.innerHTML = await res.text();
      history.replaceState(null, '', '/search?' + qs);
      var rc = document.getElementById('resultCount'); if (rc) rc.setAttribute('tabindex', '-1');
    } catch (e) {
      results.textContent = '';
      results.appendChild(document.getElementById('errorTpl').content.cloneNode(true));
    } finally { results.setAttribute('aria-busy', 'false'); }
  }
  var scheduled = (window.App ? App.debounce : function (f) { return f; })(function () { var p = currentQuery(); p.delete('page'); load(p.toString()); }, 250);

  filterForm.addEventListener('change', scheduled);
  filterForm.addEventListener('submit', function (e) { e.preventDefault(); scheduled(); });
  document.addEventListener('change', function (e) { if (e.target && e.target.id === 'sortSelect') scheduled(); });

  results.addEventListener('click', function (e) {
    var retry = e.target.closest('[data-retry]'); if (retry) { load(lastQuery || currentQuery().toString()); return; }
    var a = e.target.closest('a'); if (!a) return;
    if (a.hasAttribute('data-focus-date')) { e.preventDefault(); var dEl = document.getElementById('dateInput'); if (dEl) { dEl.scrollIntoView({ block: 'center' }); dEl.focus(); try { dEl.showPicker && dEl.showPicker(); } catch (x) { /* bỏ qua */ } } return; }
    if (a.hasAttribute('data-reset-filters')) { e.preventDefault(); resetFilters(); return; }
    var pg = a.closest('.pagination'); if (pg && a.getAttribute('href') && a.getAttribute('href').charAt(0) === '?') {
      e.preventDefault(); var p = new URLSearchParams(a.getAttribute('href').slice(1)); load(p.toString()); results.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  });

  function resetFilters() {
    filterForm.querySelectorAll('input[type=checkbox]').forEach(function (c) { c.checked = false; });
    var du = filterForm.elements.duration; if (du) du.value = '';
    filterForm.querySelectorAll('[data-range]').forEach(function (w) { w.querySelector('[data-range-min]').value = w.dataset.lo; w.querySelector('[data-range-max]').value = w.dataset.hi; w.querySelector('input[name=price_min]').value = ''; w.querySelector('input[name=price_max]').value = ''; updateRangeLabels(w); });
    var p = currentQuery(); p.delete('sort'); load(p.toString());
  }
  var resetLink = document.getElementById('resetFilters');
  if (resetLink) resetLink.addEventListener('click', function (e) { e.preventDefault(); resetFilters(); });

  /* ---------- Thanh trượt giá (hai đầu) ---------- */
  function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' đ'; }
  function updateRangeLabels(w) {
    var mn = w.querySelector('[data-range-min]'), mx = w.querySelector('[data-range-max]');
    var lab1 = filterForm.querySelector('[data-range-min-label]'), lab2 = filterForm.querySelector('[data-range-max-label]');
    if (lab1) lab1.textContent = fmt(mn.value); if (lab2) lab2.textContent = fmt(mx.value);
  }
  filterForm.querySelectorAll('[data-range]').forEach(function (w) {
    var mn = w.querySelector('[data-range-min]'), mx = w.querySelector('[data-range-max]');
    var hmn = w.querySelector('input[name=price_min]'), hmx = w.querySelector('input[name=price_max]');
    function sync(src) {
      if (+mn.value > +mx.value) { if (src === mn) mn.value = mx.value; else mx.value = mn.value; }
      hmn.value = +mn.value > +w.dataset.lo ? mn.value : ''; hmx.value = +mx.value < +w.dataset.hi ? mx.value : '';
      updateRangeLabels(w);
    }
    mn.addEventListener('input', function () { sync(mn); }); mx.addEventListener('input', function () { sync(mx); });
    mn.addEventListener('change', function () { sync(mn); }); mx.addEventListener('change', function () { sync(mx); });
  });
})();
