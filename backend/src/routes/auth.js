const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const { authRateLimit } = require('../middleware/rateLimiter');
const {
  signup,
  login,
  refresh,
  logout,
  me,
  validateSignup,
  validateLogin,
} = require('../controllers/authController');

router.post('/signup', authRateLimit, validateSignup, signup);
router.post('/login', authRateLimit, validateLogin, login);
router.post('/refresh', refresh);
router.post('/logout', authenticate, logout);
router.get('/me', authenticate, me);

module.exports = router;