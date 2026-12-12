'use strict';
const TZ = 'Asia/Ho_Chi_Minh';
const pad = (n) => String(n).padStart(2, '0');
const parts = (d) => Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
}).formatToParts(d instanceof Date ? d : new Date(d)).filter((p) => p.type !== 'literal').map((p) => [p.type, Number(p.value)]));

function parseInputLocal(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?$/.exec(String(value || ''));
  if (!m) return null;
  const d = new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4] || '00'}:${m[5] || '00'}:00+07:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}
function toInputLocal(value) {
  if (!value) return '';
  const p = parts(value);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}
function toIsoVn(value) { if (!value) return null; const d = value instanceof Date ? value : new Date(value); return Number.isNaN(d.getTime()) ? null : d.toISOString(); }
function vnDateString(value = new Date()) { const p = parts(value); return `${p.year}-${pad(p.month)}-${pad(p.day)}`; }
function addDays(dateString, amount) {
  const [y,m,d] = dateString.split('-').map(Number);
  const date = new Date(Date.UTC(y,m-1,d+amount,12));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth()+1)}-${pad(date.getUTCDate())}`;
}
function vnDayRange(dateString) {
  const start = new Date(`${dateString}T00:00:00+07:00`);
  const end = new Date(`${addDays(dateString,1)}T00:00:00+07:00`);
  return { start, end };
}
function vnParts(value) { const p=parts(value); return {year:p.year,month:p.month,day:p.day,hours:p.hour,minutes:p.minute}; }
function fmtDate(value) { if(!value)return ''; return new Intl.DateTimeFormat('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:TZ}).format(new Date(value)); }
function fmtDateTime(value) { if(!value)return ''; return new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:TZ}).format(new Date(value)); }
function fmtTime(value) { if(!value)return ''; return new Intl.DateTimeFormat('vi-VN',{hour:'2-digit',minute:'2-digit',timeZone:TZ}).format(new Date(value)); }
function formatDateVN(value) { if(!value)return ''; return new Intl.DateTimeFormat('vi-VN',{dateStyle:'medium',timeZone:TZ}).format(new Date(value)); }

module.exports={TZ,parseInputLocal,toInputLocal,toIsoVn,vnDateString,todayVN:vnDateString,addDays,vnDayRange,vnParts,fmtDate,fmtDateTime,formatDateTimeVN:fmtDateTime,formatDateVN,fmtTime,parse:(v)=>{const d=v instanceof Date?v:new Date(v);return Number.isNaN(d.getTime())?null:d;}};
