const { body, param, query, validationResult } = require('express-validator');
const chatService = require('../services/chatService');
const { parseIntSafe } = require('../utils/helpers');

const createSession = async (req, res) => {
  const { title, mode } = req.body;
  const session = await chatService.createSession(req.user.id, { title, mode });
  res.status(201).json({ session });
};

const getSessions = async (req, res) => {
  const page = parseIntSafe(req.query.page, 1);
  const limit = Math.min(parseIntSafe(req.query.limit, 20), 50);
  const sessions = await chatService.getSessions(req.user.id, { page, limit });
  res.json({ sessions });
};

const getMessages = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { sessionId } = req.params;
  const page = parseIntSafe(req.query.page, 1);
  const limit = Math.min(parseIntSafe(req.query.limit, 50), 100);
  const messages = await chatService.getSessionMessages(sessionId, req.user.id, { page, limit });
  res.json({ messages });
};

const sendMessage = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { sessionId } = req.params;
  const { content, documentIds } = req.body;

  const result = await chatService.sendMessage(sessionId, req.user.id, {
    content,
    documentIds: documentIds || [],
  });

  res.json(result);
};

const archiveSession = async (req, res) => {
  await chatService.archiveSession(req.params.sessionId, req.user.id);
  res.json({ message: 'Session archived' });
};

const validateSendMessage = [
  param('sessionId').isUUID(),
  body('content').notEmpty().trim().isLength({ max: 10000 }).withMessage('Message too long'),
  body('documentIds').optional().isArray(),
];

const validateSessionId = [param('sessionId').isUUID()];

module.exports = {
  createSession,
  getSessions,
  getMessages,
  sendMessage,
  archiveSession,
  validateSendMessage,
  validateSessionId,
};