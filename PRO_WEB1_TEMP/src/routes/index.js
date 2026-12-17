'use strict';
const express = require('express');
const { requireRole } = require('../middlewares/auth');
const { sendSuccess } = require('../utils/response');
const { exposeCsrfToken } = require('../middlewares/csrf');
const trips = require('../modules/trips/trips.routes');
const bookings = require('../modules/bookings/bookings.routes');

function load() {
  const web = express.Router();
  const api = express.Router();
  api.get('/csrf-token', exposeCsrfToken, (req, res) => sendSuccess(res, { csrf_token: res.locals.csrfToken }, 'OK'));
  // Protect every member module's /admin endpoints, including routes mounted below.
  api.use('/admin', requireRole('admin'));

  api.use(require('../modules/auth/auth.routes'));
  api.use(bookings.api);
  api.use(trips.api);
  api.use(require('../modules/users/users.routes'));
  api.use(require('../modules/tickets/tickets.routes'));
  api.use(require('../modules/checkins/checkins.routes'));
  api.use(require('../modules/payments/payments.routes').api);
  api.use(require('../modules/chatbot/chatbot.routes'));
  api.get('/staff/trips', requireRole('staff', 'admin'), async (req, res, next) => {
    try { return sendSuccess(res, { items: await require('../modules/trips').listStaffTrips(req.user) }, 'OK'); }
    catch (error) { return next(error); }
  });

  web.get('/', require('../modules/trips/trips.controller').homePage);
  web.post('/logout', (req, res, next) => {
    if (!req.session) return res.redirect('/login');
    req.session.destroy((err) => {
      if (err) return next(err);
      res.clearCookie(require('../config').sessionCookieName || 'connect.sid');
      return res.redirect('/login');
    });
  });
  web.post('/logout', (req, res, next) => {
    if (!req.session) return res.redirect('/');
    req.session.destroy((err) => {
      if (err) return next(err);
      res.clearCookie('connect.sid');
      return res.redirect('/login');
    });
  });
  web.get('/login', (_req, res) => res.render('auth/login', { layout: 'layouts/auth', title: 'Đăng nhập' }));
  // Register this before module routers so their admin pages inherit authorization.
  web.use('/admin', requireRole('admin'));
  web.use(bookings.web);
  web.use(require('../modules/payments/payments.routes').web);
  web.use(trips.web);
  web.get('/admin', (_req, res) => res.redirect('/admin/dashboard'));
  web.get('/admin/dashboard', (_req, res) => res.renderAdmin('admin/dashboard', { title: 'Báo cáo vận hành' }));
  web.get('/admin/users', (_req, res) => res.renderAdmin('admin/users', { title: 'Quản lý người dùng' }));
  web.get('/policies/:slug', async (req,res,next)=>{
    try {
      const alias = { 'dieu-khoan-su-dung': 'dieu-khoan', 'chinh-sach-huy-ve': 'dat-va-huy-ve' };
      const slug = alias[req.params.slug] || req.params.slug;
      const policy = await require('../config/db').one("SELECT title,content,updated_at FROM policies WHERE slug=$1 AND is_active=true", [slug]);
      if (!policy) return res.status(404).render('errors/404', { message: 'Không tìm thấy chính sách' });
      return res.render('content/policy-detail', { layout: 'layouts/static', title: policy.title, policy });
    } catch (error) { return next(error); }
  });
  web.get('/about', (_req, res) => res.render('content/about', { layout: 'layouts/static', title: 'Giới thiệu' }));
  web.get('/contact', (_req, res) => res.render('content/contact', { layout: 'layouts/static', title: 'Liên hệ' }));
  web.get('/faq', (_req, res) => res.redirect('/faqs'));
  web.get('/staff/trips', require('../middlewares/auth').requireRole('staff','admin'), async (req,res,next)=>{
    try { const items=await require('../config/db').many(`SELECT t.id,t.trip_code,t.status,t.departure_at,r.name AS route_name FROM trips t JOIN routes r ON r.id=t.route_id WHERE t.departure_at>now()-interval '6 hours' AND t.departure_at<now()+interval '24 hours' AND t.status IN ('active','departed') AND ($1='admin' OR EXISTS(SELECT 1 FROM trip_staff s WHERE s.trip_id=t.id AND s.user_id=$2)) ORDER BY t.departure_at LIMIT 100`,[req.user.role,req.user.id]); return res.renderMain('staff/trips',{title:'Chuyến được phân công (24 giờ tới)',trips:items}); }
    catch(error){return next(error);}
  });
  web.get('/staff/trips/:id/passengers', require('../middlewares/auth').requireRole('staff','admin'), async (req,res,next)=>{
    try {
      const db = require('../config/db'); const id = Number(req.params.id);
      if (!Number.isInteger(id)) return next();
      const trip = await db.one(`SELECT t.id,t.trip_code,t.status,t.departure_at,r.name AS route_name,
          (SELECT count(*)::int FROM trip_seats ts WHERE ts.trip_id=t.id) AS total_seats
        FROM trips t JOIN routes r ON r.id=t.route_id
        WHERE t.id=$1 AND ($2='admin' OR EXISTS(SELECT 1 FROM trip_staff s WHERE s.trip_id=t.id AND s.user_id=$3))`, [id, req.user.role, req.user.id]);
      if (!trip) return res.status(404).render('errors/404', { message: 'Không tìm thấy chuyến hoặc bạn chưa được phân công' });
      const passengers = await db.many(`SELECT st.seat_number, bi.passenger_name, bi.passenger_phone, b.booking_code, b.contact_name, b.contact_phone,
          pst.name AS pickup, dst.name AS dropoff, tk.ticket_code, tk.status AS ticket_status
        FROM booking_items bi
        JOIN bookings b ON b.id=bi.booking_id AND b.status='confirmed'
        JOIN trip_seats ts ON ts.id=bi.trip_seat_id JOIN seats st ON st.id=ts.seat_id
        LEFT JOIN tickets tk ON tk.booking_item_id=bi.id
        LEFT JOIN trip_stops tps ON tps.id=b.pickup_trip_stop_id LEFT JOIN stops pst ON pst.id=tps.stop_id
        LEFT JOIN trip_stops tds ON tds.id=b.dropoff_trip_stop_id LEFT JOIN stops dst ON dst.id=tds.stop_id
        WHERE b.trip_id=$1 ORDER BY st.seat_number`, [id]);
      return res.renderMain('staff/passengers', { title: 'Danh sách khách – ' + trip.trip_code, trip, passengers });
    } catch (error) { return next(error); }
  });
  web.get('/staff/checkin', require('../middlewares/auth').requireRole('staff','admin'), (req,res)=>res.renderMain('staff/checkin',{title:'Soát vé'}));
  web.use(require('../modules/catalog/catalog.routes'));
  web.use(require('../modules/content/content.routes'));
  api.use(require('../modules/reports/reports.routes'));
  api.use(require('../modules/catalog/catalog.routes'));
  api.use(require('../modules/content/content.routes'));
  web.get('/register', (_req, res) => res.render('auth/register', { layout: 'layouts/auth', title: 'Tạo tài khoản' }));
  web.get('/forgot-password', (_req, res) => res.render('auth/forgot-password', { layout: 'layouts/auth', title: 'Quên mật khẩu' }));
  web.get('/reset-password', (req,res)=>res.render('auth/reset-password',{layout:'layouts/auth',title:'Đặt lại mật khẩu',token:String(req.query.token||'')}));
  web.get('/account/profile', require('../middlewares/auth').requireAuth, async (req, res, next) => {
<<<<<<< HEAD
    try { const user = await require('../config/db').one('SELECT id, full_name, email, phone FROM users WHERE id=$1', [req.user.id]); res.renderMain('auth/profile', { title: 'Hồ sơ tài khoản', profile: user }); }
    catch (error) { next(error); }
=======
    try {
      const db = require('../config/db');
      const user = await db.one('SELECT id, full_name, email, phone, role, email_verified_at, created_at FROM users WHERE id=$1', [req.user.id]);
      const stats = await db.one(
        `SELECT count(*)::int AS total,
                count(*) FILTER (WHERE b.status = 'confirmed' AND t.departure_at > now())::int AS upcoming,
                count(*) FILTER (WHERE b.status = 'confirmed')::int AS paid,
                coalesce(sum(b.total_amount) FILTER (WHERE b.status = 'confirmed'), 0)::bigint AS spent
           FROM bookings b JOIN trips t ON t.id = b.trip_id WHERE b.user_id = $1`, [user.id]);
      const recent = await db.many(
        `SELECT b.booking_code, b.status, b.total_amount, t.departure_at, r.name AS route_name
           FROM bookings b JOIN trips t ON t.id = b.trip_id JOIN routes r ON r.id = t.route_id
          WHERE b.user_id = $1 ORDER BY b.created_at DESC LIMIT 4`, [user.id]);
      res.renderMain('auth/profile', { title: 'Hồ sơ tài khoản', profile: user, stats, recent });
    } catch (error) { next(error); }
>>>>>>> 440519b (Cap nhat source code moi)
  });
  web.get('/news', async (_req,res,next)=>{ try { const newsList=await require('../modules/content/news/news.service').listNews(true); return res.renderMain('content/news',{title:'Tin tức',newsList}); } catch(error){return next(error);} });
  web.get('/news/:slug', async (req,res,next)=>{ try { const article=await require('../config/db').one("SELECT title,summary,content,published_at FROM news WHERE slug=$1 AND status='published'",[req.params.slug]); if(!article)return res.status(404).render('errors/404',{message:'Không tìm thấy bài viết'}); return res.renderMain('content/news-detail',{title:article.title,article}); } catch(error){return next(error);} });
  web.get('/healthz', (_req, res) => res.json({ ok: true }));
  web.get('/favicon.ico', (_req, res) => res.status(204).end());
  return { web, api };
}

module.exports = { load };
