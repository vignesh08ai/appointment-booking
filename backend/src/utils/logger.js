'use strict';

const { createLogger, format, transports } = require('winston');
const { appConfig } = require('../config/app');

const { combine, timestamp, errors, json, colorize, printf } = format;

const devFormat = combine(
  colorize(),
  timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  errors({ stack: true }),
  printf(({ level, message, timestamp: ts, stack, ...meta }) => {
    const metaStr =
      Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : '';
    return stack
      ? `${ts} [${level}]: ${message}\n${stack}${metaStr}`
      : `${ts} [${level}]: ${message}${metaStr}`;
  })
);

const prodFormat = combine(
  timestamp(),
  errors({ stack: true }),
  json()
);

const logger = createLogger({
  level: appConfig.log.level,
  format: appConfig.env === 'production' ? prodFormat : devFormat,
  transports: [new transports.Console()],
  silent: appConfig.env === 'test',
});

// Add http level (used by morgan)
logger.http = (message) => logger.log('http', message);

module.exports = logger;
