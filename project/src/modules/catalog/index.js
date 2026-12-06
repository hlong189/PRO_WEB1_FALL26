const routeService = require('./routes/route.service');
const busService = require('./buses/bus.service');
const seatLayoutService = require('./seat-layouts/seatLayout.service');
const cancellationRuleService = require('./cancellation-rules/cancellationRule.service');

// Cổng giao tiếp duy nhất cho module khác import theo DESIGN.md mục 3.2
module.exports = {
  listActiveRoutes: routeService.listRoutes,
  getCustomerSelectableStops: routeService.getCustomerSelectableStops,
  getBusById: busService.getBusById,
  getSeatLayoutDetail: seatLayoutService.getSeatLayoutDetail,
  calculateRefundPercent: cancellationRuleService.calculateRefundPercent
};