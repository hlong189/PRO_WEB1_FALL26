/* Public API của module ticket-email (chức năng 3 - Email vé) */
const service = require('./ticket-email.service');

module.exports = {
  sendTicketsEmail: service.sendTicketsEmail,   // gọi SAU KHI COMMIT thanh toán (TV4); không bao giờ ném lỗi
  resendTickets: service.resendTickets,
};
