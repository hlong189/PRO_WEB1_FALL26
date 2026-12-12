'use strict';
/* Module checkins: nhân viên soát vé bằng QR (kiểm tra phân công, trạng thái chuyến, khung giờ mở soát). */
const express=require('express');
const db=require('../../config/db');
const tickets=require('../tickets/tickets.service');
const {requireRole}=require('../../middlewares/auth');
const {wrap}=require('../../utils/response');
const router=express.Router();

router.post('/checkins/scan',requireRole('staff','admin'),wrap(async(req,res)=>{
  const data=tickets.validPayload(req.body.qr_payload);
  if(!data)return res.status(400).json({success:false,message:'Mã QR không hợp lệ'});
  const result=await db.withTransaction(async(client)=>{
    const ticket=await db.one(`SELECT tk.id,tk.status,tk.qr_token_hash,b.trip_id,t.departure_at,t.status AS trip_status
      FROM tickets tk JOIN booking_items bi ON bi.id=tk.booking_item_id JOIN bookings b ON b.id=bi.booking_id
      JOIN trips t ON t.id=b.trip_id WHERE tk.id=$1 AND tk.ticket_code=$2 FOR UPDATE OF tk`,[data.id,data.code],client);
    if(!ticket||ticket.qr_token_hash!==data.hash)return {status:404,message:'Không tìm thấy vé'};
    if(ticket.status!=='valid')return {status:409,message:ticket.status==='checked_in'?'Vé đã được soát':'Vé đã bị hủy'};
    if(ticket.trip_status!=='active')return {status:409,message:'Chuyến xe chưa sẵn sàng soát vé'};
    const departure=new Date(ticket.departure_at).getTime();
    if(departure<Date.now()||departure>Date.now()+require('../../config').checkinOpenHoursBefore*3600000)return {status:409,message:'Chưa đến thời gian mở soát vé của chuyến'};
    if(req.user.role==='staff'){
      const assignment=await db.one('SELECT 1 FROM trip_staff WHERE trip_id=$1 AND user_id=$2',[ticket.trip_id,req.user.id],client);
      if(!assignment)return {status:403,message:'Bạn không được phân công chuyến xe này'};
    }
    await db.query(`UPDATE tickets SET status='checked_in' WHERE id=$1`,[ticket.id],client);
    await db.query('INSERT INTO checkins(ticket_id,staff_id) VALUES($1,$2)',[ticket.id,req.user.id],client);
    return {status:200,message:'Đã check-in'};
  });
  return res.status(result.status).json({success:result.status===200,message:result.message});
}));
module.exports=router;
