
const express = require('express');
const router = express.Router();

const ticketController = require('./tickets.controller');

// Chỉ người dùng đã đăng nhập mới xem được vé của tài khoản.
function requireLogin(req, res, next) {
    if (!req.session || !req.session.user) {
        return res.redirect('/login');
    }

    next();
}

router.get('/', requireLogin, ticketController.index);
router.get('/:id', requireLogin, ticketController.detail);

module.exports = router;
