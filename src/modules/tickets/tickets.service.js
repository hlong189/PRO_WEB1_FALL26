'use strict';
const crypto = require('crypto');
const QRCode = require('qrcode');
const config = require('../../config');
const db = require('../../config/db');
const codes = require('../../utils/codes');
const { sendMail, layout } = require('../../services/mailer');

const signature = (id, code) => crypto.createHmac('sha256', config.ticketQrSecret).update(`${id}.${code}`).digest('hex');
const payloadFor = (ticket) => `${ticket.id}.${ticket.ticket_code}.${signature(ticket.id, ticket.ticket_code)}`;
function validPayload(payload) {
  const [id, code, sig, ...extra] = String(payload || '').split('.');
  if (extra.length || !/^\d+$/.test(id || '') || !code || !sig) return null;
  const expected = signature(id, code);
  const a = Buffer.from(sig); const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a,b)) return null;
  return { id:Number(id), code, hash:crypto.createHash('sha256').update(sig).digest('hex') };
}

async function issueTickets(client, bookingId) {
  const items = await db.many(`SELECT bi.id FROM booking_items bi WHERE bi.booking_id=$1 ORDER BY bi.id`,[bookingId],client);
  const issued=[];
  for(const item of items){
    let ticket=await db.one('SELECT id,ticket_code FROM tickets WHERE booking_item_id=$1',[item.id],client);
    if(!ticket){
      const ticketCode=codes.ticketCode();
      ticket=await db.one('INSERT INTO tickets(booking_item_id,ticket_code,qr_token_hash) VALUES($1,$2,$3) RETURNING id,ticket_code',[item.id,ticketCode,crypto.createHash('sha256').update('pending').digest('hex')],client);
      const sig=signature(ticket.id,ticket.ticket_code);
      await db.query('UPDATE tickets SET qr_token_hash=$1 WHERE id=$2',[crypto.createHash('sha256').update(sig).digest('hex'),ticket.id],client);
    }
    issued.push(ticket);
  }
  return issued;
}

async function ticketsForBooking(bookingId) {
  return db.many(`SELECT tk.id,tk.ticket_code,tk.status,tk.created_at,bi.passenger_name,s.seat_number,
    r.name AS route_name,t.departure_at FROM tickets tk JOIN booking_items bi ON bi.id=tk.booking_item_id
    JOIN trip_seats ts ON ts.id=bi.trip_seat_id JOIN seats s ON s.id=ts.seat_id JOIN bookings b ON b.id=bi.booking_id
    JOIN trips t ON t.id=b.trip_id JOIN routes r ON r.id=t.route_id WHERE b.id=$1 ORDER BY tk.id`,[bookingId]);
}

async function sendTicketEmail(bookingId) {
  const booking=await db.one(`SELECT id,booking_code,contact_name,contact_email FROM bookings WHERE id=$1`,[bookingId]);
  if(!booking)return {ok:false,error:'booking-not-found'};
  const tickets=await ticketsForBooking(bookingId);
  const attachments=[];
  for(const ticket of tickets){
    const data=await QRCode.toBuffer(payloadFor(ticket),{type:'png',width:280,margin:1});
    attachments.push({filename:`${ticket.ticket_code}.png`,content:data,cid:`ticket-${ticket.id}`});
  }
  const rows=tickets.map(t=>`<li>${t.passenger_name} · ghế ${t.seat_number} · vé ${t.ticket_code}<br><img width="160" src="cid:ticket-${t.id}" alt="QR vé"></li>`).join('');
  return sendMail({to:booking.contact_email,bookingId,type:'ticket',subject:`Vé điện tử ${booking.booking_code}`,attachments,
    html:layout('Vé điện tử',`<p>Xin chào ${booking.contact_name}, đơn ${booking.booking_code} đã thanh toán thành công.</p><ul>${rows}</ul><p>Vui lòng xuất trình mã QR khi lên xe.</p>`)});
}

async function getTicket(code) {
  return db.one(`SELECT tk.id,tk.ticket_code,tk.status,tk.qr_token_hash,tk.booking_item_id,
    bi.passenger_name,s.seat_number,b.booking_code,b.trip_id,t.departure_at,t.status AS trip_status,r.name AS route_name
    FROM tickets tk JOIN booking_items bi ON bi.id=tk.booking_item_id JOIN trip_seats ts ON ts.id=bi.trip_seat_id
    JOIN seats s ON s.id=ts.seat_id JOIN bookings b ON b.id=bi.booking_id JOIN trips t ON t.id=b.trip_id
    JOIN routes r ON r.id=t.route_id WHERE tk.ticket_code=$1`,[code]);
}

module.exports={issueTickets,sendTicketEmail,ticketsForBooking,getTicket,payloadFor,validPayload};
