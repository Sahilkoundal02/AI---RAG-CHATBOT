const winston = require('winston');
const config = require('../config/config');

const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  config.env === 'development'
    ? winston.format.combine(winston.format.colorize(), winston.format.simple())
    : winston.format.json()
);

const logger = winston.createLogger({
  level: config.env === 'production' ? 'info' : 'debug',
  format: logFormat,
  defaultMeta: { service: 'rag-backend' },
  transports: [
    new winston.transports.Console(),
    ...(config.env === 'production'
      ? [
          new winston.transports.File({ filename: '/tmp/error.log', level: 'error' }),
          new winston.transports.File({ filename: '/tmp/combined.log' }),
        ]
      : []),
  ],
});

module.exports = logger;