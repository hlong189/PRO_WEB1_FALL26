/* Public API của module boarding (chức năng 5 - Soát vé) */
const service = require('./boarding.service');

module.exports = {
  assertTripAccess: service.assertTripAccess,   // staff được phân công chuyến, hoặc admin
  listPassengers: service.listPassengers,
};
