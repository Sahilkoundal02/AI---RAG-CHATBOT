const router = require('express').Router();
const { healthCheck: dbHealth } = require('../config/database');
const { healthCheck: redisHealth } = require('../config/redis');
const ragService = require('../services/ragService');

router.get('/', async (req, res) => {
  const checks = await Promise.allSettled([
    dbHealth(),
    redisHealth(),
    ragService.healthCheck(),
  ]);

  const [db, redis, rag] = checks.map((c) => ({
    status: c.status === 'fulfilled' ? 'healthy' : 'unhealthy',
    ...(c.status === 'fulfilled' ? c.value : { error: c.reason?.message }),
  }));

  const allHealthy = checks.every((c) => c.status === 'fulfilled');

  res.status(allHealthy ? 200 : 503).json({
    status: allHealthy ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    services: { database: db, redis, ragService: rag },
  });
});

module.exports = router;