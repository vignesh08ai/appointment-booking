'use strict';

const logger = require('../utils/logger');
const { sendError } = require('../utils/response');

/**
 * Application-level Error class that carries an HTTP status code.
 */
class AppError extends Error {
  /**
   * @param {string} message
   * @param {number} statusCode
   * @param {string} [code]
   */
  constructor(message, statusCode = 500, code = 'APP_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * 404 — Route not found.
 */
const notFoundHandler = (req, res) => {
  sendError(res, {
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    status: 404,
    code: 'NOT_FOUND',
  });
};

/**
 * Global error handler middleware (must have 4 params for Express to treat it as such).
 */
// eslint-disable-next-line no-unused-vars
const globalErrorHandler = (err, req, res, _next) => {
  // JWT errors
  if (err.name === 'JsonWebTokenError' || err.name === 'NotBeforeError') {
    return sendError(res, { message: 'Invalid token', status: 401, code: 'INVALID_TOKEN' });
  }
  if (err.name === 'TokenExpiredError') {
    return sendError(res, { message: 'Token expired', status: 401, code: 'TOKEN_EXPIRED' });
  }

  // Joi validation errors (thrown manually)
  if (err.isJoi) {
    return sendError(res, {
      message: 'Validation error',
      status: 400,
      code: 'VALIDATION_ERROR',
      details: err.details.map((d) => ({
        field: d.context?.key,
        message: d.message,
      })),
    });
  }

  // Operational errors (thrown by our code)
  if (err.isOperational) {
    return sendError(res, {
      message: err.message,
      status: err.statusCode,
      code: err.code,
    });
  }

  // Unknown / programmer errors — don't leak details
  logger.error('Unhandled error', { error: err.message, stack: err.stack });
  return sendError(res, {
    message: 'An unexpected error occurred',
    status: 500,
    code: 'INTERNAL_ERROR',
  });
};

module.exports = { AppError, notFoundHandler, globalErrorHandler };
