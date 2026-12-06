'use strict';
const path = require('path');
const express = require('express');
const expressLayouts = require('express-ejs-layouts');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const flash = require('connect-flash');
const methodOverride = require('method-override');

const config = require('./config/env');
const sessionMw = require('./middlewares/session');
const { csrfProtection, csrfLocals } = require('./middlewares/csrf');
const { attachUser } = require('./middlewares/auth');
const { locals } = require('./middlewares/locals');
const { notFoundHandler, errorHandler } = require('./middlewares/errorHandler');
const routes = require('./routes');

function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'views'));
  app.set('layout', 'layouts/main');
  app.set('layout extractScripts', true);
  app.set('layout extractStyles', true);
  app.disable('x-powered-by');
  app.use(expressLayouts);

  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          'default-src': ["'self'"],
          'script-src': ["'self'"],
          'script-src-attr': ["'none'"],
          'style-src': ["'self'", "'unsafe-inline'"],
          'img-src': ["'self'", 'data:', 'https:'],
          'font-src': ["'self'", 'data:'],
          'connect-src': ["'self'"],
          'form-action': ["'self'"],
          'frame-ancestors': ["'self'"],
          'upgrade-insecure-requests': null,
        },
      },
      crossOriginEmbedderPolicy: false,
      hsts: false,
    })
  );
  app.use(compression());
  if (!config.isTest) app.use(morgan(config.isProd ? 'combined' : 'dev', { skip: (req) => req.path.startsWith('/vendor') || req.path.startsWith('/css') || req.path.startsWith('/js') || req.path.startsWith('/img') }));

  // Tài nguyên tĩnh
  const nm = path.join(__dirname, '..', 'node_modules');
  const staticOpts = { maxAge: config.isProd ? '7d' : 0 };
  app.use('/vendor/bootstrap', express.static(path.join(nm, 'bootstrap', 'dist'), staticOpts));
  app.use('/vendor/lucide', express.static(path.join(nm, 'lucide-static'), staticOpts));
  app.use('/vendor/fonts', express.static(path.join(nm, '@fontsource', 'be-vietnam-pro', 'files'), staticOpts));
  app.use('/vendor/chartjs', express.static(path.join(nm, 'chart.js', 'dist'), staticOpts));
  app.use(express.static(path.join(__dirname, 'public'), staticOpts));

  app.get('/healthz', (req, res) => res.json({ ok: true }));
  // Không để favicon đi qua session (request song song có thể ghi đè session vừa lưu → mất đơn khách)
  app.get('/favicon.ico', (req, res) => res.status(204).end());

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());
  app.use(methodOverride('_method'));
  app.use(sessionMw);
  app.use(flash());
  app.use(attachUser);
  app.use(locals);

  // CSRF: bỏ qua webhook chatbot dùng API key (nếu có)
  app.use((req, res, next) => {
    if (req.path === '/api/v1/chatbot/webhook') return next();
    return csrfProtection(req, res, next);
  });
  app.use(csrfLocals);

  const { web, api } = routes.load();
  app.use('/api/v1', api);
  app.use('/', web);

  // Dự phòng khi chưa có trang chủ (module static): chuyển tới trang tìm chuyến
  app.get('/', (req, res) => res.redirect('/search'));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
