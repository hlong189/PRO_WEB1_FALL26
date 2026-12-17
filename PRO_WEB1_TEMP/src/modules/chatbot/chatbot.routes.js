'use strict';
const router=require('express').Router();
const db=require('../../config/db');
const {wrap}=require('../../utils/response');
const {limiter}=require('../../middlewares/rateLimit');
const trips=require('../trips/trips.service');
const {vnDateString,addDays}=require('../../utils/datetime');

router.post('/chatbot/message',limiter({windowMs:60000,limit:20}),wrap(async(req,res)=>{
  const message=String(req.body.message||'').trim().slice(0,1000);
  if(!message)return res.status(400).json({success:false,message:'Hãy nhập câu hỏi'});
  const terms=message.toLocaleLowerCase('vi').split(/\s+/).filter((x)=>x.length>3).slice(0,6);
  let answer='Tôi có thể hỗ trợ tìm chuyến, tra cứu đặt vé và giải đáp chính sách. Bạn vui lòng cho biết tuyến/ngày đi hoặc mã đặt chỗ.';
  const bookingCode=message.match(/\b[A-HJ-NP-Z2-9]{8}\b/i)?.[0];
  const email=message.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0];
  const phone=message.match(/(?:\+?84|0)[\d\s().-]{8,14}/)?.[0];
  if(bookingCode&&(email||phone)){
    const booking=await require('../bookings/bookings.service').lookup(bookingCode,email||phone);
    answer=booking?`Đặt chỗ ${booking.booking_code} hiện ở trạng thái ${booking.status}.`:'Không tìm thấy đặt chỗ khớp mã và thông tin liên hệ.';
  } else if(/hủy|hoàn|chính sách|đổi vé|cancel/i.test(message)){
    const faq=await db.one(`SELECT question,answer FROM faqs WHERE is_active AND (question ILIKE '%hủy%' OR question ILIKE '%hoàn%') ORDER BY display_order LIMIT 1`);
    const rules=await db.many('SELECT min_hours_before_departure,refund_percent FROM cancellation_rules WHERE is_active ORDER BY min_hours_before_departure DESC');
    answer=faq?.answer || `Chính sách hoàn tiền theo thời gian trước giờ chạy: ${rules.map(r=>`${r.min_hours_before_departure} giờ: ${r.refund_percent}%`).join('; ')}. Bạn có thể mở trang Chính sách để xem chi tiết.`;
  } else if(/tìm chuyến|chuyến xe|đi từ|đến/i.test(message)){
    const provinces=await db.many('SELECT DISTINCT province FROM stations WHERE is_active AND station_kind=\'station\' ORDER BY province');
    const found=provinces.map(x=>x.province).filter(x=>message.toLocaleLowerCase('vi').includes(x.toLocaleLowerCase('vi'))).sort((a,b)=>message.toLocaleLowerCase('vi').indexOf(a.toLocaleLowerCase('vi'))-message.toLocaleLowerCase('vi').indexOf(b.toLocaleLowerCase('vi')));
    if(found.length>=2){
      const dateMatch=message.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0];
      const date=dateMatch||addDays(vnDateString(),2);
      const result=await trips.searchTrips({from:found[0],to:found[1],departure_date:date,passengers:1});
      answer=result.items?.length?`Có ${result.total} chuyến từ ${found[0]} đến ${found[1]} ngày ${date}. Mở trang tìm chuyến để xem giờ chạy, giá và ghế trống.`:`Chưa có chuyến phù hợp từ ${found[0]} đến ${found[1]} ngày ${date}.`;
    }
  } else if(/faq|câu hỏi|thanh toán|đặt vé|hành lý/i.test(message)){
    let faq=null;
    for(const term of terms){faq=await db.one('SELECT question,answer FROM faqs WHERE is_active AND (question ILIKE $1 OR answer ILIKE $1) ORDER BY display_order LIMIT 1',[`%${term}%`]);if(faq)break;}
    if(faq)answer=faq.answer;
  }
  const sessionId=String(req.sessionID||'').slice(0,120)||null;
  await db.query('INSERT INTO chat_messages(session_id,user_id,message,response) VALUES($1,$2,$3,$4)',[sessionId,req.user?.id||null,message,answer]);
  return res.json({success:true,data:{answer}});
}));
module.exports=router;
