const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const config = require('../config/config');
const { query } = require('../config/database');
const { redisClient } = require('../config/redis');

const generateAccessToken = (payload) => {
  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
    issuer: 'rag-chatbot',
    audience: 'rag-chatbot-client',
  });
};

const generateRefreshToken = () => {
  return crypto.randomBytes(64).toString('hex');
};

const verifyAccessToken = (token) => {
  return jwt.verify(token, config.jwt.secret, {
    issuer: 'rag-chatbot',
    audience: 'rag-chatbot-client',
  });
};

const storeRefreshToken = async (userId, token, expiresInDays = 7) => {
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);
  await query(
    'INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
    [userId, tokenHash, expiresAt]
  );
};

const validateRefreshToken = async (token) => {
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const result = await query(
    `SELECT rt.*, u.id as uid, u.email, u.full_name, u.is_active
     FROM refresh_tokens rt
     JOIN users u ON rt.user_id = u.id
     WHERE rt.token_hash = $1 AND rt.revoked = FALSE AND rt.expires_at > NOW()`,
    [tokenHash]
  );
  return result.rows[0] || null;
};

const revokeRefreshToken = async (token) => {
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  await query(
    'UPDATE refresh_tokens SET revoked = TRUE WHERE token_hash = $1',
    [tokenHash]
  );
};

const revokeAllUserTokens = async (userId) => {
  await query('UPDATE refresh_tokens SET revoked = TRUE WHERE user_id = $1', [userId]);
};

const blacklistAccessToken = async (token, expiresIn) => {
  await redisClient.set(`blacklist:${token}`, '1', 'EX', expiresIn);
};

const isAccessTokenBlacklisted = async (token) => {
  const result = await redisClient.get(`blacklist:${token}`);
  return result !== null;
};

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  storeRefreshToken,
  validateRefreshToken,
  revokeRefreshToken,
  revokeAllUserTokens,
  blacklistAccessToken,
  isAccessTokenBlacklisted,
};