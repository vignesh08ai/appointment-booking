'use strict';

const rateLimit = require('express-rate-limit');
const { appConfig } = require('../config/app');
const { sendError } = require('../utils/response');

const rateLimitHandler = (req, res) =>
  sendError(res, {
    message: 'Too many requests — please try again later',
    status: 429,
    code: 'RATE_LIMITED',
  });

/**
 * Global rate limiter applied to all routes.
 */
const globalRateLimiter = rateLimit({
  windowMs: appConfig.rateLimit.windowMs,
  max: appConfig.rateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
  skip: () => appConfig.env === 'test',
});

/**
 * Stricter rate limiter for auth endpoints.
 */
const authRateLimiter = rateLimit({
  windowMs: appConfig.rateLimit.windowMs,
  max: appConfig.rateLimit.authMax,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
  skip: () => appConfig.env === 'test',
});

module.exports = { globalRateLimiter, authRateLimiter };
