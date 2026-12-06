/* modules/catalog - TV2 sở hữu. BẢN TỐI THIỂU: các hàm đọc mà chatbot/hủy vé cần. */
const { query } = require('../../config/db');

async function getStationProvinces() {
  const { rows } = await query(`SELECT DISTINCT province FROM stations WHERE is_active ORDER BY province`);
  return rows.map((r) => r.province);
}

/** DATABASE 4.2: luật đang hoạt động có min_hours lớn nhất mà <= số giờ còn lại; không có -> 0% */
async function getRefundPercent(hoursBeforeDeparture, db = { query }) {
  const { rows } = await db.query(
    `SELECT refund_percent FROM cancellation_rules
      WHERE is_active AND min_hours_before_departure <= $1::numeric
      ORDER BY min_hours_before_departure DESC LIMIT 1`, [hoursBeforeDeparture]);
  return rows[0] ? rows[0].refund_percent : 0;
}

async function listCancellationRules() {
  const { rows } = await query(
    `SELECT min_hours_before_departure, refund_percent FROM cancellation_rules
      WHERE is_active ORDER BY min_hours_before_departure DESC`);
  return rows;
}

async function listActiveFaqs() {
  const { rows } = await query(
    `SELECT question, answer FROM faqs WHERE is_active ORDER BY display_order`);
  return rows;
}

async function listActivePolicies() {
  const { rows } = await query(
    `SELECT title, slug, policy_type, content FROM policies WHERE is_active ORDER BY id`);
  return rows;
}

module.exports = { getStationProvinces, getRefundPercent, listCancellationRules, listActiveFaqs, listActivePolicies };
