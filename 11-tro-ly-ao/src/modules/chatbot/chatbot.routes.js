const express = require('express');
const c = require('./chatbot.controller');
const { validate } = require('../../middlewares/validate');
const { limiter } = require('../../middlewares/rateLimit');
const { messageSchema } = require('./chatbot.validation');

const router = express.Router();
// 20 tin nhắn / phút / IP (API 2.9)
router.post('/chatbot/messages', limiter({ windowMs: 60 * 1000, limit: 20 }), validate(messageSchema), c.send);
module.exports = router;
