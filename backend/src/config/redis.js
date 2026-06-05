const Redis = require('ioredis');
const config = require('./config');
const logger = require('../utils/logger');

const createRedisClient = (name = 'default') => {
  const client = new Redis(config.redis.url, {
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    lazyConnect: false,
    retryStrategy: (times) => {
      if (times > 10) {
        logger.error(`Redis ${name}: max retries reached`);
        return null;
      }
      return Math.min(times * 100, 3000);
    },
  });

  client.on('connect', () => logger.info(`Redis ${name}: connected`));
  client.on('ready', () => logger.info(`Redis ${name}: ready`));
  client.on('error', (err) => logger.error(`Redis ${name}: error`, { error: err.message }));
  client.on('close', () => logger.warn(`Redis ${name}: connection closed`));

  return client;
};

const redisClient = createRedisClient('main');
const redisPubSub = createRedisClient('pubsub');

const get = async (key) => {
  const value = await redisClient.get(key);
  return value ? JSON.parse(value) : null;
};

const set = async (key, value, ttlSeconds = config.redis.ttl) => {
  await redisClient.set(key, JSON.stringify(value), 'EX', ttlSeconds);
};

const del = async (key) => {
  await redisClient.del(key);
};

const exists = async (key) => {
  return (await redisClient.exists(key)) === 1;
};

const healthCheck = async () => {
  const pong = await redisClient.ping();
  return { status: pong === 'PONG' ? 'healthy' : 'unhealthy', pong };
};

module.exports = {
  redisClient,
  redisPubSub,
  get,
  set,
  del,
  exists,
  healthCheck,
};