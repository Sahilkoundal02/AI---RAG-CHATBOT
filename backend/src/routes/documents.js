const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const { uploadRateLimit } = require('../middleware/rateLimiter');
const {
  uploadMiddleware,
  uploadDocument,
  getDocuments,
  getDocument,
  deleteDocument,
} = require('../controllers/documentController');

router.use(authenticate);

router.get('/', getDocuments);
router.post('/', uploadRateLimit, uploadMiddleware, uploadDocument);
router.get('/:documentId', getDocument);
router.delete('/:documentId', deleteDocument);

module.exports = router;