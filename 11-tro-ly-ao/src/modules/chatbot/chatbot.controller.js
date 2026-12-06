const { sendSuccess } = require('../../utils/response');
const service = require('./chatbot.service');

async function send(req, res) {
  req.session.chat = true;               // giữ session ổn định để gắn hội thoại với phiên
  const data = await service.handleMessage({
    message: req.valid.body.message, conversationId: req.valid.body.conversation_id,
    user: req.user, sessionId: req.sessionID, ip: req.ip,
  });
  return sendSuccess(res, data, 'OK');
}
module.exports = { send };
