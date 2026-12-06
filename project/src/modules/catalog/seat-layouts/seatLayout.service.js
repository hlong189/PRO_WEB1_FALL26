const db = require('../../../config/db');
const repo = require('./seatLayout.repository');

const httpError = (status, message) => Object.assign(new Error(message), { status });

exports.listSeatLayouts = () => repo.findAll();

exports.getSeatLayoutDetail = async (id) => {
  const layout = await repo.findByIdWithSeats(id);
  if (!layout) throw httpError(404, 'Không tìm thấy sơ đồ ghế.');
  return layout;
};

exports.createSeatLayout = async (data) => {
  const codes = new Set();
  const positions = new Set();
  for (const s of data.seats) {
    if (s.floor > data.total_floors || s.row_idx >= data.total_rows || s.col_idx >= data.total_cols) {
      throw httpError(400, `Tọa độ ghế ${s.seat_code} vượt quá kích thước sơ đồ.`);
    }
    const pos = `${s.floor}-${s.row_idx}-${s.col_idx}`;
    if (codes.has(s.seat_code) || positions.has(pos)) {
      throw httpError(400, `Mã ghế ${s.seat_code} hoặc vị trí (${pos}) bị trùng lặp.`);
    }
    codes.add(s.seat_code);
    positions.add(pos);
  }
  return db.withTransaction((client) => repo.insertWithSeats(client, data));
};

exports.deleteSeatLayout = async (id) => {
  const deleted = await repo.remove(id);
  if (!deleted) throw httpError(404, 'Không tìm thấy sơ đồ ghế.');
};