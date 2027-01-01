'use strict';

const appConfig = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3001', 10),
  host: process.env.HOST || '0.0.0.0',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',

  jwt: {
    secret: process.env.JWT_SECRET || 'dev_secret_change_in_prod_32chars!!',
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
    refreshSecret:
      process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret_change_in_prod!!',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },

  bcrypt: {
    rounds: parseInt(process.env.BCRYPT_ROUNDS || '12', 10),
  },

  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
    max: parseInt(process.env.RATE_LIMIT_MAX || '100', 10),
    authMax: parseInt(process.env.AUTH_RATE_LIMIT_MAX || '10', 10),
  },

  db: {
    path: process.env.DB_PATH || './data/codemie.db',
  },

  log: {
    level: process.env.LOG_LEVEL || 'info',
  },
};

// Warn about default secrets in non-test environments
if (
  appConfig.env === 'production' &&
  appConfig.jwt.secret.startsWith('dev_secret')
) {
  throw new Error('JWT_SECRET must be set in production environment');
}

module.exports = { appConfig };
