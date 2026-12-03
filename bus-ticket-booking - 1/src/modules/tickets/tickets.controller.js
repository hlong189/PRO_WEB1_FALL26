
const ticketService = require('./tickets.service');

async function index(req, res, next) {
    try {
        const userId = req.session.user.id;
        const tickets = await ticketService.getMyTickets(userId);

        res.render('tickets/index', {
            title: 'Vé của tôi',
            tickets
        });
    } catch (error) {
        next(error);
    }
}

async function detail(req, res, next) {
    try {
        const userId = req.session.user.id;
        const ticketId = Number(req.params.id);

        if (!Number.isInteger(ticketId) || ticketId <= 0) {
            return res.status(400).send('Mã vé không hợp lệ');
        }

        const ticket = await ticketService.getTicketDetail(
            ticketId,
            userId
        );

        res.render('tickets/detail', {
            title: 'Chi tiết vé',
            ticket
        });
    } catch (error) {
        if (error.message === 'Không tìm thấy vé') {
            return res.status(404).render('errors/404');
        }

        next(error);
    }
}

module.exports = {
    index,
    detail
};
