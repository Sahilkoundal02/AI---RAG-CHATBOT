const bcrypt = require('bcryptjs');
const { User } = require('../models');
const {
  generateAccessToken,
  generateRefreshToken,
  storeRefreshToken,
  validateRefreshToken,
  revokeRefreshToken,
  revokeAllUserTokens,
  blacklistAccessToken,
} = require('../utils/jwt');

const SALT_ROUNDS = 12;

const signup = async ({ email, password, fullName }) => {
  const existing = await User.findByEmail(email);
  if (existing) {
    const err = new Error('Email already registered');
    err.status = 409;
    throw err;
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await User.create({ email, passwordHash, fullName });

  const accessToken = generateAccessToken({ userId: user.id, email: user.email });
  const refreshToken = generateRefreshToken();
  await storeRefreshToken(user.id, refreshToken);

  return { user, accessToken, refreshToken };
};

const login = async ({ email, password }) => {
  const user = await User.findByEmail(email);
  if (!user) {
    const err = new Error('Invalid credentials');
    err.status = 401;
    throw err;
  }

  if (!user.is_active) {
    const err = new Error('Account is deactivated');
    err.status = 403;
    throw err;
  }

  const passwordValid = await bcrypt.compare(password, user.password_hash);
  if (!passwordValid) {
    const err = new Error('Invalid credentials');
    err.status = 401;
    throw err;
  }

  await User.updateLastLogin(user.id);

  const accessToken = generateAccessToken({ userId: user.id, email: user.email });
  const refreshToken = generateRefreshToken();
  await storeRefreshToken(user.id, refreshToken);

  const { password_hash, ...safeUser } = user;
  return { user: safeUser, accessToken, refreshToken };
};

const refresh = async (token) => {
  const stored = await validateRefreshToken(token);
  if (!stored) {
    const err = new Error('Invalid or expired refresh token');
    err.status = 401;
    throw err;
  }

  await revokeRefreshToken(token);

  const accessToken = generateAccessToken({ userId: stored.user_id, email: stored.email });
  const newRefreshToken = generateRefreshToken();
  await storeRefreshToken(stored.user_id, newRefreshToken);

  return { accessToken, refreshToken: newRefreshToken };
};

const logout = async (userId, accessToken) => {
  await revokeAllUserTokens(userId);
  // Blacklist current access token for ~15 min
  await blacklistAccessToken(accessToken, 900);
};

module.exports = { signup, login, refresh, logout };