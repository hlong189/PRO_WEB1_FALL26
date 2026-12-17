'use strict';
/* Module users: hồ sơ cá nhân, đổi mật khẩu, quản trị người dùng. */
const express = require('express');
const bcrypt = require('bcrypt');
const Joi = require('joi');
const db = require('../../config/db');
const { requireAuth, requireRole } = require('../../middlewares/auth');
const router = express.Router();
const api = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
router.patch('/auth/profile', requireAuth, api(async(req,res)=>{
  const schema=Joi.object({full_name:Joi.string().trim().min(2).max(150).required(),phone:Joi.string().trim().max(20).allow('',null)});
  const {error,value}=schema.validate(req.body); if(error)return res.status(400).json({success:false,message:'Thông tin không hợp lệ'});
  const user=await db.one('UPDATE users SET full_name=$1,phone=$2,updated_at=now() WHERE id=$3 RETURNING id,full_name,email,phone,role',[value.full_name,value.phone||null,req.user.id]);
  return res.json({success:true,data:{user}});
}));
router.post('/auth/change-password', requireAuth, api(async(req,res)=>{
  const user=await db.one('SELECT password_hash FROM users WHERE id=$1',[req.user.id]);
  if(!user || !(await bcrypt.compare(String(req.body.current_password||''),user.password_hash))) return res.status(400).json({success:false,message:'Mật khẩu hiện tại không đúng'});
  const next=String(req.body.new_password||''); if(next.length<8)return res.status(400).json({success:false,message:'Mật khẩu mới cần ít nhất 8 ký tự'});
  await db.query('UPDATE users SET password_hash=$1,updated_at=now() WHERE id=$2',[await bcrypt.hash(next,12),req.user.id]);
  return res.json({success:true,message:'Đã đổi mật khẩu'});
}));
router.get('/admin/users',requireRole('admin'),api(async(req,res)=>{
  const users=await db.many('SELECT id,full_name,email,phone,role,status,email_verified_at,created_at FROM users ORDER BY id DESC');
  return res.json({success:true,data:{items:users}});
}));
router.patch('/admin/users/:id/status',requireRole('admin'),api(async(req,res)=>{
  const status=req.body.status; if(!['active','locked'].includes(status))return res.status(400).json({success:false,message:'Trạng thái không hợp lệ'});
  if(Number(req.params.id)===req.user.id)return res.status(400).json({success:false,message:'Không thể tự khóa tài khoản'});
  const user=await db.one('UPDATE users SET status=$1,updated_at=now() WHERE id=$2 RETURNING id,status',[status,req.params.id]);
  if(!user)return res.status(404).json({success:false,message:'Không tìm thấy người dùng'});
  return res.json({success:true,data:{user}});
}));

module.exports = router;
