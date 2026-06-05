const { query, transaction } = require('../config/database');

// User model helpers
const User = {
  async findByEmail(email) {
    const result = await query('SELECT * FROM users WHERE email = $1', [email]);
    return result.rows[0] || null;
  },

  async findById(id) {
    const result = await query(
      'SELECT id, email, full_name, is_active, created_at, last_login FROM users WHERE id = $1',
      [id]
    );
    return result.rows[0] || null;
  },

  async create({ email, passwordHash, fullName }) {
    const result = await query(
      'INSERT INTO users (email, password_hash, full_name) VALUES ($1, $2, $3) RETURNING id, email, full_name, created_at',
      [email, passwordHash, fullName]
    );
    return result.rows[0];
  },

  async updateLastLogin(id) {
    await query('UPDATE users SET last_login = NOW() WHERE id = $1', [id]);
  },
};

// ChatSession model helpers
const ChatSession = {
  async findByUser(userId, { limit = 20, offset = 0 } = {}) {
    const result = await query(
      `SELECT cs.*, 
        (SELECT content FROM messages WHERE session_id = cs.id ORDER BY created_at DESC LIMIT 1) as last_message,
        (SELECT COUNT(*) FROM messages WHERE session_id = cs.id) as message_count
       FROM chat_sessions cs
       WHERE cs.user_id = $1 AND cs.is_archived = FALSE
       ORDER BY cs.updated_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    );
    return result.rows;
  },

  async findById(id, userId) {
    const result = await query(
      'SELECT * FROM chat_sessions WHERE id = $1 AND user_id = $2',
      [id, userId]
    );
    return result.rows[0] || null;
  },

  async create({ userId, title, mode }) {
    const result = await query(
      'INSERT INTO chat_sessions (user_id, title, mode) VALUES ($1, $2, $3) RETURNING *',
      [userId, title || 'New Chat', mode || 'general']
    );
    return result.rows[0];
  },

  async updateTitle(id, userId, title) {
    const result = await query(
      'UPDATE chat_sessions SET title = $1 WHERE id = $2 AND user_id = $3 RETURNING *',
      [title, id, userId]
    );
    return result.rows[0] || null;
  },

  async archive(id, userId) {
    await query(
      'UPDATE chat_sessions SET is_archived = TRUE WHERE id = $1 AND user_id = $2',
      [id, userId]
    );
  },

  async touch(id) {
    await query('UPDATE chat_sessions SET updated_at = NOW() WHERE id = $1', [id]);
  },
};

// Message model helpers
const Message = {
  async findBySession(sessionId, { limit = 50, offset = 0 } = {}) {
    const result = await query(
      'SELECT * FROM messages WHERE session_id = $1 ORDER BY created_at ASC LIMIT $2 OFFSET $3',
      [sessionId, limit, offset]
    );
    return result.rows;
  },

  async create({ sessionId, userId, role, content, metadata = {} }) {
    const result = await query(
      'INSERT INTO messages (session_id, user_id, role, content, metadata) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [sessionId, userId, role, content, JSON.stringify(metadata)]
    );
    return result.rows[0];
  },

  async getRecentForContext(sessionId, limit = 10) {
    const result = await query(
      `SELECT role, content FROM messages 
       WHERE session_id = $1 
       ORDER BY created_at DESC 
       LIMIT $2`,
      [sessionId, limit]
    );
    return result.rows.reverse();
  },
};

// Document model helpers
const Document = {
  async findByUser(userId) {
    const result = await query(
      'SELECT id, original_name, file_size, status, chunk_count, created_at, session_id FROM documents WHERE user_id = $1 ORDER BY created_at DESC',
      [userId]
    );
    return result.rows;
  },

  async findById(id, userId) {
    const result = await query(
      'SELECT * FROM documents WHERE id = $1 AND user_id = $2',
      [id, userId]
    );
    return result.rows[0] || null;
  },

  async create({ userId, sessionId, filename, originalName, fileSize, filePath, mimeType }) {
    const result = await query(
      `INSERT INTO documents (user_id, session_id, filename, original_name, file_size, file_path, mime_type)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [userId, sessionId, filename, originalName, fileSize, filePath, mimeType]
    );
    return result.rows[0];
  },

  async updateStatus(id, status, { chunkCount, errorMessage } = {}) {
    const result = await query(
      `UPDATE documents SET status = $1, chunk_count = COALESCE($2, chunk_count), error_message = $3
       WHERE id = $4 RETURNING *`,
      [status, chunkCount, errorMessage, id]
    );
    return result.rows[0] || null;
  },

  async findBySession(sessionId, userId) {
    const result = await query(
      'SELECT * FROM documents WHERE session_id = $1 AND user_id = $2 AND status = $3',
      [sessionId, userId, 'ready']
    );
    return result.rows;
  },
};

module.exports = { User, ChatSession, Message, Document };