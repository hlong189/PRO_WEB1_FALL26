/* Phần SQL dùng chung cho các báo cáo (chức năng 7-10). Báo cáo CHỈ ĐỌC.
   Mọi mốc thời gian tính theo ngày giờ Việt Nam rồi đổi về TIMESTAMPTZ để so sánh. */
const { TZ } = require('../../utils/datetime');

const FROM_TS = `(($1::date)::timestamp AT TIME ZONE '${TZ}')`;
const TO_TS = `((($2::date) + 1)::timestamp AT TIME ZONE '${TZ}')`;      // loại trừ (exclusive)
const ROUTE = `($3::int IS NULL OR t.route_id = $3)`;
const COUNTED_TRIPS = `t.status IN ('active','departed','completed')`;   // chuyến có ghế để bán
const PAID = `p.status IN ('success','refunded')`;

module.exports = { FROM_TS, TO_TS, ROUTE, COUNTED_TRIPS, PAID };
