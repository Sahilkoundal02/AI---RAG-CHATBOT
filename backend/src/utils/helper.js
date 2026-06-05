const crypto = require('crypto');

const sanitizeUser = (user) => {
  const { password_hash, ...safe } = user;
  return safe;
};

const generateRequestId = () => crypto.randomUUID();

const paginationMeta = (total, page, limit) => ({
  total,
  page,
  limit,
  totalPages: Math.ceil(total / limit),
  hasNext: page * limit < total,
  hasPrev: page > 1,
});

const parseIntSafe = (val, fallback = 0) => {
  const parsed = parseInt(val, 10);
  return isNaN(parsed) ? fallback : parsed;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const truncate = (str, max = 100) =>
  str && str.length > max ? str.slice(0, max) + '...' : str;

module.exports = { sanitizeUser, generateRequestId, paginationMeta, parseIntSafe, sleep, truncate };