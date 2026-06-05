const { RateLimiterRedis } = require('rate-limiter-flexible');
const { redisClient } = require('../config/redis');
const config = require('../config/config');
const logger = require('../utils/logger');

const createLimiter = (opts) =>
  new RateLimiterRedis({
    storeClient: redisClient,
    ...opts,
  });

const generalLimiter = createLimiter({
  keyPrefix: 'rl_general',
  points: config.rateLimit.max,
  duration: Math.floor(config.rateLimit.windowMs / 1000),
});

const authLimiter = createLimiter({
  keyPrefix: 'rl_auth',
  points: config.rateLimit.authMax,
  duration: 900,
  blockDuration: 900,
});

const chatLimiter = createLimiter({
  keyPrefix: 'rl_chat',
  points: 30,
  duration: 60,
});

const uploadLimiter = createLimiter({
  keyPrefix: 'rl_upload',
  points: 10,
  duration: 3600,
});

const applyLimiter = (limiter) => async (req, res, next) => {
  const key = req.user?.id || req.ip;
  try {
    await limiter.consume(key);
    next();
  } catch (rlRes) {
    const retryAfter = Math.ceil(rlRes.msBeforeNext / 1000);
    logger.warn('Rate limit exceeded', { key, retryAfter });
    res.set('Retry-After', retryAfter);
    res.status(429).json({
      error: 'Too many requests',
      retryAfter,
    });
  }
};

module.exports = {
  generalRateLimit: applyLimiter(generalLimiter),
  authRateLimit: applyLimiter(authLimiter),
  chatRateLimit: applyLimiter(chatLimiter),
  uploadRateLimit: applyLimiter(uploadLimiter),
};