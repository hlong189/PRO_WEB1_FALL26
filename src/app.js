'use strict';
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const pgSession = require('connect-pg-simple')(session);
const flash = require('connect-flash');
const methodOverride = require('method-override');
const expressLayouts = require('express-ejs-layouts');
const config = require('./config');
const { pool } = require('./config/db');
const { attachUser } = require('./middlewares/auth');
const { doubleCsrfProtection, exposeCsrfToken } = require('./middlewares/csrf');
const { notFoundHandler, errorHandler } = require('./middlewares/errorHandler');
const routes = require('./routes');
const { formatDateTimeVN } = require('./utils/datetime');
const { formatVND } = require('./utils/money');
const { badge } = require('./utils/status-labels');

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.isProd ? 1 : false);
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'views'));
  app.use(expressLayouts);
  app.set('layout', 'layouts/main');
  app.set('layout extractScripts', true);
  app.set('layout extractStyles', true);
  app.locals.fmt = { dateTime: formatDateTimeVN, money: formatVND };
  app.locals.badge = badge;
<<<<<<< HEAD
=======
  app.locals.PROVINCES = require('./utils/provinces').PROVINCES;
>>>>>>> 440519b (Cap nhat source code moi)
  app.locals.hasChatWidget = true;
  app.use(helmet({ contentSecurityPolicy: false }));
  if (!config.isTest) app.use(morgan('dev'));
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true, limit: '100kb' }));
  app.use(cookieParser());
  app.use(methodOverride('_method'));
  app.use(express.static(path.join(__dirname, 'public')));
  app.use('/vendor/bootstrap', express.static(path.join(__dirname, '..', 'node_modules', 'bootstrap', 'dist')));
  app.use('/vendor/fonts', express.static(path.join(__dirname, '..', 'node_modules', '@fontsource', 'be-vietnam-pro', 'files')));
  app.use('/vendor/lucide', express.static(path.join(__dirname, '..', 'node_modules', 'lucide-static')));
  app.use(session({
    store: new pgSession({ pool, tableName: 'sessions', createTableIfMissing: false }),
    secret: config.sessionSecret, resave: false, saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', secure: config.cookieSecure, maxAge: 7 * 24 * 60 * 60 * 1000 },
  }));
  app.use(flash());
  app.use(attachUser);
  app.use((req, res, next) => {
    res.renderMain = (view, data = {}) => res.render(view, { ...data, layout: 'layouts/main' });
    res.renderAdmin = (view, data = {}) => res.render(view, { ...data, layout: 'layouts/admin' });
    res.flashRedirect = (url, type, message) => { if (req.flash) req.flash(type, message); return res.redirect(url); };
    res.locals.successMessages = req.flash('success');
    res.locals.errorMessages = req.flash('error');
    res.locals.infoMessages = req.flash('info');
    // Form templates can use errors on both initial render and validation re-render.
    res.locals.errors = {};
    res.locals.title = 'Bus Ticket Booking';
    res.locals.user = req.user || null;
    res.locals.query = req.query || {};
    res.locals.config = config;
    res.locals.statusBadge = (module, status) => badge(module, status);
    res.locals.qs = (values) => { const params = new URLSearchParams(); Object.entries(values || {}).forEach(([k,v]) => { if(v !== undefined && v !== null && v !== '') params.set(k,String(v)); }); const result=params.toString(); return result ? `?${result}` : ''; };
    res.locals.icon = (name, cls = '', size = 20) => `<svg class="icon ${cls}" width="${Number(size)}" height="${Number(size)}" aria-hidden="true" focusable="false"><use href="/vendor/lucide/sprite.svg#${String(name).replace(/[^a-z0-9-]/g, '')}"></use></svg>`;
    res.locals.fmtMoney = formatVND;
    res.locals.currentUrl = req.originalUrl;
    res.locals.currentPath = req.path;
    res.locals.navActive = '';
    res.locals.adminActive = '';
    res.locals.fmtDateTime = formatDateTimeVN;
    res.locals.fmtDate = require('./utils/datetime').fmtDate;
    res.locals.fmtTime = require('./utils/datetime').fmtTime;
    res.locals.vnDateString = require('./utils/datetime').vnDateString;
    res.locals.fmtDuration = (mins) => `${Math.floor((mins || 0) / 60)} giờ ${(mins || 0) % 60 ? `${(mins || 0) % 60} phút` : ''}`;
    res.locals.fmtDayMonth = (d) => d ? new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(d)) : '';
    res.locals.weekdayName = (d) => d ? new Intl.DateTimeFormat('vi-VN', { weekday: 'long', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(d)) : '';
    res.locals.busLabel = (type, seats) => `${type === 'sleeper' ? 'Giường nằm' : type === 'limousine' ? 'Limousine' : 'Ghế ngồi'}${seats ? ` ${seats} chỗ` : ''}`;
    res.locals.statusLabel = (module, status) => ((require('./utils/status-labels').MAP[module] || {})[status] || [status])[0];
    res.locals.nextDayLabel = (from, to) => from && to && new Date(from).getDate() !== new Date(to).getDate() ? '(+1 ngày)' : '';
    res.locals.fmtNumber = (n) => Number(n || 0).toLocaleString('vi-VN');
    res.locals.STOP_TYPE_LABELS = { pickup: 'Điểm đón', rest: 'Dừng nghỉ', dropoff: 'Điểm trả' };
    res.locals.AMENITY_LABELS = { wifi: 'Wi-Fi', water: 'Nước uống', usb: 'Cổng sạc USB', blanket: 'Chăn', tv: 'TV' };
    res.locals.AMENITY_ICONS = { wifi: 'wifi', water: 'cup-soda', usb: 'zap', blanket: 'bed', tv: 'tv' };
    next();
  });
  app.get('/api/v1/csrf-token', exposeCsrfToken, (req, res) => res.json({ success: true, data: { csrf_token: res.locals.csrfToken } }));
  app.use(doubleCsrfProtection);
  app.use((req, res, next) => !req.path.startsWith('/api') ? exposeCsrfToken(req, res, next) : next());
  const mounted = routes.load();
  app.use('/api/v1', mounted.api);
  app.use('/', mounted.web);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
module.exports = { createApp };
