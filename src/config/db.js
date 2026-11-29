'use strict';
const mockData = require('./mockData');

// Demo adapter only: this project runs against in-memory mock data, not PostgreSQL.
// Replace this module with the shared PostgreSQL adapter before production integration.
const db = {
  query: async (sql, params, client) => {
    return { rows: [], rowCount: 0 };
  },

  one: async (sql, params, client) => {
    const s = String(sql).toLowerCase();
    const trips = mockData.getTrips();

    if (s.includes('count(*)::int as n')) {
      if (s.includes("status = 'active'")) {
        return { n: trips.filter(t => t.status === 'active').length };
      }
      return { n: trips.length };
    }

    if (s.includes('from trips t') && s.includes('where t.id = $1')) {
      const id = Number(params && params[0]);
      const t = trips.find(x => x.id === id);
      return t || null;
    }

    if (s.includes('from routes') && s.includes('where id = $1')) {
      const id = Number(params && params[0]);
      return mockData.MOCK_ROUTES.find(r => r.id === id) || null;
    }

    if (s.includes('from trip_seats')) {
      return { booked: 28, held: 0, available: 12, total: 40 };
    }

    if (s.includes('select count(*) filter')) {
      return { active_bookings: 5, passengers: 28, confirmed_bookings: 5 };
    }

    if (s.includes('select (select count(*)::int from bookings')) {
      return { bookings: 5, passengers: 28, paid: 5 };
    }

    if (s.includes('select st.id from stations')) {
      return { id: 1 };
    }

    return { n: trips.length };
  },

  oneOrNone: async (sql, params, client) => {
    return db.one(sql, params, client);
  },

  many: async (sql, params, client) => {
    const s = String(sql).toLowerCase();
    const trips = mockData.getTrips();

    if (s.includes('from stations') && s.includes('group by province')) {
      return [
        { name: 'TP. Hồ Chí Minh', station_count: 5 },
        { name: 'Lâm Đồng', station_count: 2 },
        { name: 'Khánh Hòa', station_count: 3 },
      ];
    }

    if (s.includes('from stations')) {
      return mockData.MOCK_STATIONS;
    }

    if (s.includes('from routes')) {
      return mockData.MOCK_ROUTES;
    }

    if (s.includes('from buses')) {
      return mockData.MOCK_BUSES;
    }

    if (s.includes('from stops')) {
      return mockData.MOCK_STOPS;
    }

    if (s.includes("from users where role = 'staff'")) {
      return [
        { id: 1, full_name: 'Trần Văn Nhân (Soát vé)', email: 'nhanvien1@nhaxe.vn' },
        { id: 2, full_name: 'Lê Thị Thu (Soát vé)', email: 'nhanvien2@nhaxe.vn' },
      ];
    }

    if (s.includes('from trip_stops')) {
      const id = Number(params && params[0]);
      const t = trips.find(x => x.id === id);
      return (t && t.stops) || [];
    }

    if (s.includes('from trip_staff')) {
      const id = Number(params && params[0]);
      const t = trips.find(x => x.id === id);
      return (t && t.staff) || [];
    }

    if (s.includes('from trips t') && s.includes('group by t.status')) {
      const counts = {};
      trips.forEach(t => { counts[t.status] = (counts[t.status] || 0) + 1; });
      return Object.keys(counts).map(k => ({ status: k, n: counts[k] }));
    }

    if (s.includes('select to_char(t.departure_at')) {
      return [
        { day: '2026-11-28', min_price: 300000, trips: 3 },
        { day: '2026-11-29', min_price: 350000, trips: 1 },
      ];
    }

    if (s.includes('select os.id as from_id')) {
      return [
        {
          from_id: 1, from_station: 'Bến xe Miền Đông', from_province: 'TP. Hồ Chí Minh',
          to_id: 2, to_station: 'Bến xe Liên Tỉnh Đà Lạt', to_province: 'Lâm Đồng',
          duration: 390, min_price: 300000, trips: 3
        },
        {
          from_id: 1, from_station: 'Bến xe Miền Đông', from_province: 'TP. Hồ Chí Minh',
          to_id: 3, to_station: 'Bến xe Phía Nam Nha Trang', to_province: 'Khánh Hòa',
          duration: 480, min_price: 450000, trips: 1
        }
      ];
    }

    return trips;
  },

  manyOrNone: async (sql, params, client) => {
    return db.many(sql, params, client);
  },

  withTransaction: async (cb) => {
    return cb(db);
  },
};

module.exports = db;
