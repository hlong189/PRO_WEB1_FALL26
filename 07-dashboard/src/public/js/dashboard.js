(function () {
  var el = document.getElementById('report-data');
  if (!el || typeof Chart === 'undefined') return;
  var series = JSON.parse(el.textContent).series;
  new Chart(document.getElementById('revenue-chart'), {
    type: 'bar',
    data: { labels: series.map(function (s) { return s.period; }),
      datasets: [{ label: 'Doanh thu thực (VND)', data: series.map(function (s) { return s.net; }), backgroundColor: '#2563EB', borderRadius: 4 }] },
    options: { responsive: true, plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: true, ticks: { callback: function (v) { return v.toLocaleString('vi-VN'); } } } } },
  });
})();
