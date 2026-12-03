
const crypto = require('crypto');
const QRCode = require('qrcode');
const repository = require('./tickets.repository');

const QR_SECRET = process.env.TICKET_QR_SECRET;

function createSignature(ticketCode) {
    if (!QR_SECRET) {
        throw new Error('Thiếu TICKET_QR_SECRET trong file .env');
    }

    return crypto
        .createHmac('sha256', QR_SECRET)
        .update(ticketCode)
        .digest('hex')
        .slice(0, 32);
}

function createQRContent(ticketCode) {
    const signature = createSignature(ticketCode);

    return `${ticketCode}.${signature}`;
}

async function createTicketQR(ticketCode) {
    const content = createQRContent(ticketCode);

    return QRCode.toDataURL(content, {
        width: 220,
        margin: 2,
        errorCorrectionLevel: 'M'
    });
}

// Chỉ gọi hàm này sau khi cổng thanh toán
// đã xác thực giao dịch thành công.
async function issueTicketsForBooking(client, bookingId) {
    const bookingResult = await client.query(
        `SELECT id, booking_code, status
         FROM bookings
         WHERE id = $1
         FOR UPDATE`,
        [bookingId]
    );

    const booking = bookingResult.rows[0];

    if (!booking) {
        throw new Error('Không tìm thấy đơn đặt vé');
    }

    if (booking.status !== 'confirmed') {
        throw new Error('Đơn đặt vé chưa được xác nhận');
    }

    const paymentResult = await client.query(
        `SELECT id
         FROM payments
         WHERE booking_id = $1
           AND status = 'success'
         LIMIT 1`,
        [bookingId]
    );

    if (paymentResult.rowCount === 0) {
        throw new Error('Đơn chưa thanh toán thành công');
    }

    const itemsResult = await client.query(
        `SELECT bi.id
         FROM booking_items bi
         WHERE bi.booking_id = $1
         ORDER BY bi.id`,
        [bookingId]
    );

    const tickets = [];

    for (let i = 0; i < itemsResult.rows.length; i++) {
        const item = itemsResult.rows[i];

        const ticketCode =
            `${booking.booking_code}-${String(i + 1).padStart(2, '0')}`;

        const result = await client.query(
            `INSERT INTO tickets
                (booking_item_id, ticket_code, status)
             VALUES ($1, $2, 'valid')
             ON CONFLICT (booking_item_id)
             DO NOTHING
             RETURNING id, ticket_code, status`,
            [item.id, ticketCode]
        );

        // Nếu vé đã tồn tại thì không tạo trùng.
        if (result.rowCount > 0) {
            tickets.push(result.rows[0]);
        }
    }

    return tickets;
}

async function getMyTickets(userId) {
    return repository.getTicketsByUser(userId);
}

async function getTicketDetail(ticketId, userId) {
    const ticket = await repository.getTicketDetail(ticketId, userId);

    if (!ticket) {
        throw new Error('Không tìm thấy vé');
    }

    ticket.qrCode = await createTicketQR(ticket.ticket_code);

    return ticket;
}

module.exports = {
    issueTicketsForBooking,
    getMyTickets,
    getTicketDetail,
    createSignature
};
