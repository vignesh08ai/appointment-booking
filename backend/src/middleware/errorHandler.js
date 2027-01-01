'use strict';

const logger = require('../utils/logger');
const { sendError } = require('../utils/response');

/**
 * Global error handler middleware (must have 4 params for Express to treat it as such).
 *
 * @param {Error} err
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  logger.error('Error caught by errorHandler', { error: err.message, stack: err.stack });

  // Sequelize ValidationError
  if (err.name === 'SequelizeValidationError') {
    return sendError(res, {
      message: 'Validation error',
      status: 422,
      code: 'VALIDATION_ERROR',
      details: err.errors.map((e) => e.message),
    });
  }

  // Sequelize UniqueConstraintError
  if (err.name === 'SequelizeUniqueConstraintError') {
    const field = err.errors?.[0]?.path ?? 'field';
    return sendError(res, {
      message: `${field} already exists`,
      status: 409,
      code: 'UNIQUE_CONSTRAINT_ERROR',
    });
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError' || err.name === 'NotBeforeError') {
    return sendError(res, { message: 'Invalid token', status: 401, code: 'INVALID_TOKEN' });
  }
  if (err.name === 'TokenExpiredError') {
    return sendError(res, { message: 'Token expired', status: 401, code: 'TOKEN_EXPIRED' });
  }

  // Operational errors (thrown by our code via createError)
  if (err.statusCode) {
    return sendError(res, {
      message: err.message,
      status: err.statusCode,
      code: err.code ?? 'APP_ERROR',
    });
  }

  // Unknown / programmer errors — don't leak details
  return sendError(res, {
    message: 'An unexpected error occurred',
    status: 500,
    code: 'INTERNAL_ERROR',
  });
};

/**
 * Creates an operational error with an HTTP status code.
 *
 * @param {string} message
 * @param {number} statusCode
 * @returns {Error}
 */
const createError = (message, statusCode) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

module.exports = errorHandler;
module.exports.createError = createError;
