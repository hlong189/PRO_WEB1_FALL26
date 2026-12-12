'use strict';
const router=require('express').Router();
const db=require('../../config/db');
const {wrap}=require('../../utils/response');

router.get('/admin/reports/summary',wrap(async(_req,res)=>{
  const row=await db.one(`SELECT
    (SELECT count(*)::int FROM trips WHERE status='active' AND departure_at>now()) AS upcoming_trips,
    (SELECT count(*)::int FROM bookings WHERE status='confirmed') AS confirmed_bookings,
    (SELECT COALESCE(sum(amount),0)::bigint FROM payments WHERE status='success') AS revenue,
    (SELECT count(*)::int FROM tickets WHERE status='valid') AS valid_tickets,
    (SELECT count(*)::int FROM tickets WHERE status='checked_in') AS checked_in_tickets`);
  return res.json({success:true,data:row});
}));
router.get('/admin/reports/revenue',wrap(async(req,res)=>{
  const {from,to}=req.query;
  const rows=await db.many(`SELECT date_trunc('day',p.paid_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS day,
      sum(p.amount)::bigint AS revenue,count(*)::int AS transactions
    FROM payments p WHERE p.status='success' AND p.paid_at >= COALESCE($1::date, current_date-29)
      AND p.paid_at < COALESCE($2::date+1,current_date+1)
    GROUP BY 1 ORDER BY 1`,[from||null,to||null]);
  return res.json({success:true,data:{items:rows}});
}));
router.get('/admin/reports/revenue-by-route',wrap(async(req,res)=>{
  const {from,to}=req.query;
  const rows=await db.many(`SELECT r.name AS route_name,sum(p.amount)::bigint AS revenue,count(DISTINCT b.id)::int AS bookings,
      (SELECT count(*)::int FROM tickets tk JOIN booking_items bi2 ON bi2.id=tk.booking_item_id JOIN bookings b2 ON b2.id=bi2.booking_id JOIN trips t2 ON t2.id=b2.trip_id WHERE t2.route_id=r.id AND tk.status IN ('valid','checked_in')) AS tickets
    FROM payments p JOIN bookings b ON b.id=p.booking_id JOIN trips t ON t.id=b.trip_id JOIN routes r ON r.id=t.route_id
    WHERE p.status='success' AND p.paid_at >= COALESCE($1::date, current_date-29) AND p.paid_at < COALESCE($2::date+1,current_date+1)
    GROUP BY r.id,r.name ORDER BY revenue DESC`,[from||null,to||null]);
  return res.json({success:true,data:{items:rows}});
}));
router.get('/admin/reports/tickets',wrap(async(_req,res)=>{
  const rows=await db.many(`SELECT tk.status,count(*)::int AS count FROM tickets tk GROUP BY tk.status ORDER BY tk.status`);
  return res.json({success:true,data:{items:rows}});
}));
router.get('/admin/reports/occupancy',wrap(async(_req,res)=>{
  const rows=await db.many(`SELECT t.id,t.trip_code,r.name AS route_name,t.departure_at,
      count(ts.id)::int AS total_seats,count(*) FILTER(WHERE ts.status='booked')::int AS booked_seats,
      round(100.0*count(*) FILTER(WHERE ts.status='booked')/NULLIF(count(ts.id),0),1) AS occupancy_percent
    FROM trips t JOIN routes r ON r.id=t.route_id LEFT JOIN trip_seats ts ON ts.trip_id=t.id
    WHERE t.departure_at>=now()-interval '30 days' AND t.status<>'draft' GROUP BY t.id,r.name ORDER BY booked_seats DESC, t.departure_at LIMIT 20`);
  return res.json({success:true,data:{items:rows}});
}));
module.exports=router;
