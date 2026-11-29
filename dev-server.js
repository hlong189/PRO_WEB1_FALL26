'use strict';
const express = require('express');
const path = require('path');
const trips = require('./src/modules/trips/trips.routes');
const { vnDateString, fmtDate } = require('./src/utils/datetime');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'src/views'));

// Layout wrapper chuẩn cho toàn bộ trang SSR
function wrapWithLayout(title, contentHtml, activeNav = 'search') {
  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} - Đặt Vé Xe Khách</title>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css">
  <link rel="stylesheet" href="/css/trips.css">
  <style>
    :root {
      --color-primary: #1E3A8A;
      --color-action: #2563EB;
      --color-muted: #64748B;
      --color-border: #E2E8F0;
      --color-danger: #DC2626;
      --color-success: #16A34A;
      --color-text: #0F172A;
      --color-bg: #F8FAFC;
    }
    body {
      background-color: var(--color-bg);
      color: var(--color-text);
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
    }
    .main-header {
      background: #fff;
      border-bottom: 1px solid var(--color-border);
      padding: 12px 0;
      position: sticky;
      top: 0;
      z-index: 1020;
    }
    .brand-logo {
      font-size: 1.25rem;
      font-weight: 700;
      color: var(--color-primary);
      text-decoration: none;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .nav-link-custom {
      color: var(--color-muted);
      font-weight: 600;
      padding: 8px 14px;
      border-radius: 8px;
      text-decoration: none;
      transition: all 0.2s;
    }
    .nav-link-custom:hover {
      color: var(--color-action);
      background: #EEF3FB;
    }
    .nav-link-custom.active {
      color: var(--color-action);
      background: #EEF3FB;
    }
    .main-footer {
      margin-top: auto;
      background: #fff;
      border-top: 1px solid var(--color-border);
      padding: 24px 0;
      color: var(--color-muted);
      font-size: 0.88rem;
    }
    .surface {
      background: #fff;
      border: 1px solid var(--color-border);
      border-radius: 12px;
    }
    .pill {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 20px;
      font-size: 0.78rem;
      font-weight: 600;
    }
    .pill-success { background: #DCFCE7; color: #15803D; }
    .pill-neutral { background: #F1F5F9; color: #475569; }
    .pill-info { background: #E0F2FE; color: #0369A1; }
    .pill-danger { background: #FEE2E2; color: #B91C1C; }
  </style>
</head>
<body>
  <header class="main-header">
    <div class="container d-flex justify-content-between align-items-center">
      <a href="/search" class="brand-logo">
        <i class="bi bi-bus-front text-primary fs-3"></i>
        <span>Vexere · TV3 Lịch chạy</span>
      </a>
      <nav class="d-flex align-items-center gap-2">
        <a href="/search" class="nav-link-custom ${activeNav === 'search' ? 'active' : ''}">
          <i class="bi bi-search me-1"></i> Tìm chuyến xe
        </a>
        <a href="/admin/trips" class="nav-link-custom ${activeNav === 'trips' ? 'active' : ''}">
          <i class="bi bi-speedometer2 me-1"></i> Quản trị chuyến (Admin)
        </a>
      </nav>
    </div>
  </header>

  <main class="flex-grow-1 py-4">
    ${contentHtml}
  </main>

  <footer class="main-footer text-center">
    <div class="container">
      <p class="mb-1"><strong>Module TV3 - Trip Management & Search</strong> (Hệ thống đặt vé xe khách)</p>
      <p class="small text-muted mb-0">Thiết kế chuẩn SSR (Express + EJS) theo 10 màn hình đặc tả ScreenWeb1.</p>
    </div>
  </footer>

  <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
</body>
</html>`;
}

// Icon mapper sang Bootstrap Icons
const ICON_MAP = {
  'search': 'bi-search',
  'map-pin': 'bi-geo-alt-fill',
  'x': 'bi-x-lg',
  'arrow-right': 'bi-arrow-right',
  'calendar-days': 'bi-calendar-date',
  'sliders-horizontal': 'bi-sliders',
  'bus-front': 'bi-bus-front',
  'clock': 'bi-clock',
  'wifi': 'bi-wifi',
  'water': 'bi-cup-straw',
  'cup-soda': 'bi-cup-straw',
  'zap': 'bi-usb-symbol',
  'usb': 'bi-usb-symbol',
  'blanket': 'bi-square-fill',
  'bed': 'bi-moon-stars',
  'tv': 'bi-tv',
  'check': 'bi-check-circle-fill',
  'circle-x': 'bi-x-circle-fill',
  'triangle-alert': 'bi-exclamation-triangle-fill',
  'circle': 'bi-circle',
  'lock': 'bi-lock-fill',
  'pencil': 'bi-pencil-square',
  'eye': 'bi-eye-fill',
  'trash-2': 'bi-trash3',
  'arrow-up': 'bi-arrow-up',
  'arrow-down': 'bi-arrow-down',
  'plus': 'bi-plus-lg',
  'info': 'bi-info-circle-fill'
};

app.use((req, res, next) => {
  res.locals.csrfToken = 'test-token';
  res.locals.config = { seatHoldMinutes: 15, hotline: '1900 6067' };
  res.locals.qs = (obj) => {
    const params = new URLSearchParams();
    if (obj) {
      Object.keys(obj).forEach(k => {
        if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '') {
          params.append(k, obj[k]);
        }
      });
    }
    const s = params.toString();
    return s ? '?' + s : '';
  };
  res.locals.icon = (name, cls = '', size = 18) => {
    const biClass = ICON_MAP[name] || 'bi-dot';
    return `<i class="bi ${biClass} ${cls}" style="font-size: ${size}px;" aria-hidden="true"></i>`;
  };
  res.locals.fmtMoney = (n) => (n !== undefined && n !== null ? Number(n).toLocaleString('vi-VN') + ' đ' : '0 đ');
  res.locals.fmtDate = fmtDate;
  res.locals.vnDateString = vnDateString;
  res.locals.fmtTime = (d) => (d ? new Date(d).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }) : '');
  res.locals.fmtDuration = (m) => `${Math.floor((m||0)/60)} giờ ${(m||0)%60 ? ((m||0)%60 + ' phút') : ''}`;
  res.locals.fmtDayMonth = (d) => (d ? new Date(d).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }) : '');
  res.locals.weekdayName = (d) => {
    const dayNames = ['Chủ Nhật','Thứ Hai','Thứ Ba','Thứ Tư','Thứ Năm','Thứ Sáu','Thứ Bảy'];
    return d ? dayNames[new Date(d).getDay()] : '';
  };
  res.locals.busLabel = (type, seats) => {
    const t = type === 'sleeper' ? 'Giường nằm' : type === 'limousine' ? 'Limousine VIP' : 'Ghế ngồi';
    return `${t} ${seats ? seats + ' chỗ' : ''}`;
  };
  res.locals.statusLabel = (mod, st) => {
    const map = { active: 'Đang mở bán', draft: 'Bản nháp', departed: 'Đã xuất bến', completed: 'Hoàn thành', cancelled: 'Đã hủy' };
    return map[st] || st;
  };
  res.locals.statusBadge = (mod, st) => {
    const map = {
      active: '<span class="pill pill-success">Đang mở bán</span>',
      draft: '<span class="pill pill-neutral">Bản nháp</span>',
      departed: '<span class="pill pill-info">Đã xuất bến</span>',
      completed: '<span class="pill pill-neutral">Hoàn thành</span>',
      cancelled: '<span class="pill pill-danger">Đã hủy</span>'
    };
    return map[st] || `<span class="pill">${st}</span>`;
  };
  res.locals.nextDayLabel = (dep, arr) => {
    if (!dep || !arr) return '';
    const d1 = new Date(dep).getDate();
    const d2 = new Date(arr).getDate();
    return d2 !== d1 ? '(+1 ngày)' : '';
  };
  res.locals.fmtNumber = (n) => (n !== undefined && n !== null ? Number(n).toLocaleString('vi-VN') : '0');
  res.locals.STOP_TYPE_LABELS = { pickup: 'Điểm đón', rest: 'Dừng nghỉ', dropoff: 'Điểm trả' };
  res.locals.AMENITY_LABELS = { wifi: 'Wi-Fi miễn phí', water: 'Nước uống', usb: 'Cổng sạc USB', blanket: 'Chăn đắp', tv: 'Màn hình TV' };
  res.locals.AMENITY_ICONS = { wifi: 'wifi', water: 'cup-soda', usb: 'zap', blanket: 'bed', tv: 'tv' };

  // Render bọc vào Layout Bootstrap chuẩn để xem trọn vẹn màn hình
  res.renderMain = (view, data) => {
    app.render(view, { ...res.locals, ...data }, (err, html) => {
      if (err) return next(err);
      res.send(wrapWithLayout(data.title || 'Tìm chuyến xe', html, data.navActive || 'search'));
    });
  };

  res.renderAdmin = (view, data) => {
    app.render(view, { ...res.locals, ...data }, (err, html) => {
      if (err) return next(err);
      res.send(wrapWithLayout(data.title || 'Quản lý chuyến xe', html, 'trips'));
    });
  };

  res.flashRedirect = (url) => res.redirect(url);
  next();
});

app.use(express.static(path.join(__dirname, 'src/public')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Gắn routes module TV3
app.use('/', trips.web);
app.use('/api/v1', trips.api);

// Chuyển hướng / -> /search
app.get('/', (req, res) => res.redirect('/search'));

// Trang xem danh mục mockup (Index để tiện đối chiếu từng màn hình)
app.get('/screens', (req, res) => {
  const screens = [
    { num: '01', title: 'Tìm chuyến & gợi ý địa điểm (Landing)', url: '/search', desc: 'Mockup 01' },
    { num: '02', title: 'Kết quả tìm chuyến & Bộ lọc', url: '/search?from=Bến+xe+Miền+Đông&from_ref=s:1&to=Bến+xe+Liên+Tỉnh+Đà+Lạt&to_ref=s:2&date=2026-11-28', desc: 'Mockup 02' },
    { num: '03', title: 'Chi tiết chuyến xe & Lộ trình', url: '/trips/1', desc: 'Mockup 03' },
    { num: '04', title: 'Không có chuyến phù hợp (Empty State)', url: '/search?from=Bến+xe+Miền+Đông&from_ref=s:1&to=Bến+xe+Liên+Tỉnh+Đà+Lạt&to_ref=s:2&date=2030-01-01', desc: 'Mockup 04' },
    { num: '05', title: 'Quản lý chuyến xe (Admin Index)', url: '/admin/trips', desc: 'Mockup 05' },
    { num: '06', title: 'Tạo chuyến xe mới (Admin Form)', url: '/admin/trips/new', desc: 'Mockup 06' },
    { num: '07', title: 'Chi tiết & Trạng thái mở bán (Show Admin)', url: '/admin/trips/5', desc: 'Mockup 07 (Bản nháp)' },
    { num: '08', title: 'Sửa chuyến & Xung đột lịch xe', url: '/admin/trips/1/edit', desc: 'Mockup 08' },
    { num: '09', title: 'Địa điểm cần được xác nhận', url: '/search?from=DiaDiemLa&to=NoiKhac&date=2026-11-28', desc: 'Mockup 09' },
    { num: '10', title: 'Xác nhận hủy chuyến (Modal Admin)', url: '/admin/trips/1', desc: 'Mockup 10' }
  ];

  let html = `
    <div class="container py-4">
      <div class="surface p-4 mb-4">
        <h3 class="fw-bold mb-2">🎯 Danh sách 10 Màn hình Mockup (ScreenWeb1)</h3>
        <p class="text-muted mb-0">Đối chiếu trực tiếp mã nguồn TV3 hiện tại với 10 màn hình trong file vẽ <code>ScreenWeb1.zip</code>:</p>
      </div>
      <div class="row g-3">
  `;

  screens.forEach(s => {
    html += `
      <div class="col-12 col-md-6">
        <div class="surface p-3 h-100 d-flex flex-column justify-content-between">
          <div>
            <div class="d-flex justify-content-between align-items-center mb-1">
              <span class="badge bg-primary">Màn hình ${s.num}</span>
              <span class="small text-muted">${s.desc}</span>
            </div>
            <h6 class="fw-bold text-dark mt-2 mb-2">${s.title}</h6>
          </div>
          <div class="mt-3">
            <a href="${s.url}" class="btn btn-sm btn-outline-primary w-100">Mở màn hình này <i class="bi bi-box-arrow-up-right ms-1"></i></a>
          </div>
        </div>
      </div>
    `;
  });

  html += `</div></div>`;
  res.send(wrapWithLayout('Danh mục màn hình ScreenWeb1', html, 'screens'));
});

const PORT = 3000;
const server = app.listen(PORT, () => {
  console.log(`\n======================================================`);
  console.log(`  🚀 Server Node.js / Express (SSR) của TV3 đã sẵn sàng!`);
  console.log(`  - 🎯 Mục lục 10 màn hình:    http://localhost:${PORT}/screens`);
  console.log(`  - 01 & 02: Tìm chuyến xe:     http://localhost:${PORT}/search`);
  console.log(`  - 03: Chi tiết chuyến:        http://localhost:${PORT}/trips/1`);
  console.log(`  - 05: Quản lý chuyến (Admin): http://localhost:${PORT}/admin/trips`);
  console.log(`  - 06: Tạo chuyến mới:         http://localhost:${PORT}/admin/trips/new`);
  console.log(`======================================================\n`);
});

module.exports = server;
