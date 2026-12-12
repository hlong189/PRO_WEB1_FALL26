'use strict';
const cron = require('node-cron');
const svc = require('./bookings.service');

let task = null;
/** Mỗi 60 giây: nhả ghế giữ quá hạn và chuyển đơn chờ thanh toán quá hạn sang 'expired'. */
function start() {
  if (task) return task;
  const run = () => svc.expireDueHolds().then((r) => { if (r.expired_bookings || r.released_seats) console.log(`[job] hết hạn giữ ghế: ${r.expired_bookings} đơn, ${r.released_seats} ghế`); }).catch((e) => console.error('[job] expireDueHolds lỗi:', e.message));
  task = cron.schedule('* * * * *', run);
  run();
  return task;
}
function stop() { if (task) { task.stop(); task = null; } }
module.exports = { start, stop };
