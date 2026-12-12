'use strict';
const express=require('express');
const db=require('../../config/db');
const tickets=require('./tickets.service');
const {requireRole}=require('../../middlewares/auth');
const {wrap}=require('../../utils/response');
const router=express.Router();

router.get('/tickets/:code',wrap(async(req,res)=>{
  const ticket=await tickets.getTicket(req.params.code);
  if(!ticket||ticket.status==='cancelled'||ticket.trip_status==='cancelled')return res.status(404).json({success:false,message:'Không tìm thấy vé hợp lệ'});
  const {qr_token_hash,...safe}=ticket;
  return res.json({success:true,data:{ticket:safe,qr_payload:tickets.payloadFor(ticket)}});
}));
router.get('/tickets/:code/qr',wrap(async(req,res)=>{
  const ticket=await tickets.getTicket(req.params.code);
  if(!ticket||ticket.status==='cancelled')return res.status(404).json({success:false,message:'Không tìm thấy vé hợp lệ'});
  const QRCode=require('qrcode');
  res.type('svg').send(await QRCode.toString(tickets.payloadFor(ticket),{type:'svg',margin:1}));
}));
module.exports=router;
