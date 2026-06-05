const { ChatSession, Message } = require('../models');
const ragService = require('./ragService');
const { get, set } = require('../config/redis');
const logger = require('../utils/logger');

const CONTEXT_WINDOW = 10;

const createSession = async (userId, { title, mode } = {}) => {
  return ChatSession.create({ userId, title, mode });
};

const getSessions = async (userId, { page = 1, limit = 20 } = {}) => {
  const offset = (page - 1) * limit;
  return ChatSession.findByUser(userId, { limit, offset });
};

const getSessionMessages = async (sessionId, userId, { page = 1, limit = 50 } = {}) => {
  const session = await ChatSession.findById(sessionId, userId);
  if (!session) {
    const err = new Error('Session not found');
    err.status = 404;
    throw err;
  }
  const offset = (page - 1) * limit;
  return Message.findBySession(sessionId, { limit, offset });
};

const sendMessage = async (sessionId, userId, { content, documentIds = [] }) => {
  const session = await ChatSession.findById(sessionId, userId);
  if (!session) {
    const err = new Error('Session not found');
    err.status = 404;
    throw err;
  }

  // Save user message
  const userMessage = await Message.create({
    sessionId,
    userId,
    role: 'user',
    content,
  });

  // Get conversation context
  const history = await Message.getRecentForContext(sessionId, CONTEXT_WINDOW);

  let aiResponse;
  let metadata = {};

  try {
    if (session.mode === 'rag' && documentIds.length > 0) {
      const ragResult = await ragService.queryRag({
        question: content,
        documentIds,
        userId,
        conversationHistory: history,
      });
      aiResponse = ragResult.answer;
      metadata = {
        sources: ragResult.sources,
        retrievalScore: ragResult.score,
        mode: 'rag',
      };
    } else {
      const generalResult = await ragService.queryGeneral({
        question: content,
        conversationHistory: history,
      });
      aiResponse = generalResult.answer;
      metadata = { mode: 'general' };
    }
  } catch (error) {
    logger.error('AI service error', { error: error.message, sessionId });
    aiResponse = "I'm sorry, I encountered an error processing your request. Please try again.";
    metadata = { error: true };
  }

  // Save assistant message
  const assistantMessage = await Message.create({
    sessionId,
    userId,
    role: 'assistant',
    content: aiResponse,
    metadata,
  });

  // Update session timestamp and title if first message
  await ChatSession.touch(sessionId);

  const messageCount = history.length;
  if (messageCount <= 1 && content.length > 5) {
    const autoTitle = content.slice(0, 60) + (content.length > 60 ? '...' : '');
    await ChatSession.updateTitle(sessionId, userId, autoTitle);
  }

  return { userMessage, assistantMessage };
};

const archiveSession = async (sessionId, userId) => {
  const session = await ChatSession.findById(sessionId, userId);
  if (!session) {
    const err = new Error('Session not found');
    err.status = 404;
    throw err;
  }
  await ChatSession.archive(sessionId, userId);
};

module.exports = {
  createSession,
  getSessions,
  getSessionMessages,
  sendMessage,
  archiveSession,
};