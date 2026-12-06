const createConversation = async (db, { userId, sessionId }) => {
  const { rows } = await db.query(
    `INSERT INTO chatbot_conversations (user_id, session_id) VALUES ($1, $2) RETURNING id`, [userId || null, sessionId]);
  return rows[0].id;
};

/** Chỉ chủ hội thoại (cùng session hoặc cùng user) mới dùng lại được conversation_id */
const findOwnedConversation = async (db, { id, userId, sessionId }) => {
  const { rows } = await db.query(
    `SELECT id FROM chatbot_conversations
      WHERE id = $1 AND (session_id = $2 OR ($3::int IS NOT NULL AND user_id = $3))`, [id, sessionId, userId || null]);
  return rows[0] || null;
};

const addMessage = (db, conversationId, sender, message) =>
  db.query(`INSERT INTO chatbot_messages (conversation_id, sender_type, message) VALUES ($1,$2,$3)`,
    [conversationId, sender, message]);

module.exports = { createConversation, findOwnedConversation, addMessage };
