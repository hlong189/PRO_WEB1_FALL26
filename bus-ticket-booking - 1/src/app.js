
const express = require('express');
const path = require('path');
const expressLayouts = require('express-ejs-layouts');
const helmet = require('helmet');
const morgan = require('morgan');

const app = express();

// ================================
// 1. CẤU HÌNH VIEW ENGINE
// ================================
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(expressLayouts);
app.set('layout', 'layouts/main');

// ================================
// 2. MIDDLEWARE CƠ BẢN
// ================================
app.use(helmet({
    contentSecurityPolicy: false
}));

app.use(morgan('dev'));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ================================
// 3. STATIC FILES
// ================================
app.use(
    express.static(path.join(__dirname, 'public'))
);

// ================================
// 4. ROUTES
// ================================

// Trang chủ kiểm tra server
app.get('/health', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'Server is running!'
    });
});

// Module vé điện tử
const ticketRoutes = require('./modules/tickets/tickets.routes');
app.use('/tickets', ticketRoutes);

// TODO: Gắn các module khác tại đây khi đã có router.
// Ví dụ:
// app.use('/auth', require('./modules/auth/auth.routes'));
// app.use('/trips', require('./modules/trips/trips.routes'));
// app.use('/bookings', require('./modules/bookings/bookings.routes'));
// app.use('/payments', require('./modules/payments/payments.routes'));

// ================================
// 5. TRANG 404
// ================================
app.use((req, res) => {
    res.status(404).send('404 - Không tìm thấy trang!');
});

// ================================
// 6. ERROR HANDLER
// ================================
app.use((err, req, res, next) => {
    console.error(err);

    const statusCode = err.status || err.statusCode || 500;

    res.status(statusCode).send(
        statusCode === 500
            ? 'Đã xảy ra lỗi máy chủ!'
            : err.message
    );
});

module.exports = app;
