'use strict';
const { query } = require('../config/db');
const { E } = require('../utils/errors');

async function attachUser(req, res, next) {
  try {
    const sessionUser = req.session && req.session.user;
    if (sessionUser) {
      const user = await query('SELECT id, full_name, email, phone, role, status FROM users WHERE id = $1', [sessionUser.id]);
      if (user.rows[0] && user.rows[0].status === 'active') req.user = user.rows[0];
      else if (req.session) delete req.session.user;
    }
    res.locals.currentUser = req.user || null;
    next();
  } catch (error) { next(error); }
}

function requireAuth(req, res, next) {
  if (req.user) return next();
  if (req.originalUrl.startsWith('/api')) return next(E.unauthenticated());
  return res.redirect(`/login?next=${encodeURIComponent(req.originalUrl)}`);
}

function requireRole(...roles) {
  return [requireAuth, (req, _res, next) => roles.includes(req.user.role) ? next() : next(E.forbidden())];
}

module.exports = { attachUser, requireAuth, requireRole, requireAdmin: requireRole('admin') };
