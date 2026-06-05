const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const { chatRateLimit } = require('../middleware/rateLimiter');
const {
  createSession,
  getSessions,
  getMessages,
  sendMessage,
  archiveSession,
  validateSendMessage,
  validateSessionId,
} = require('../controllers/chatController');

router.use(authenticate);

router.get('/sessions', getSessions);
router.post('/sessions', createSession);
router.delete('/sessions/:sessionId', validateSessionId, archiveSession);
router.get('/sessions/:sessionId/messages', validateSessionId, getMessages);
router.post('/sessions/:sessionId/messages', chatRateLimit, validateSendMessage, sendMessage);

module.exports = router;