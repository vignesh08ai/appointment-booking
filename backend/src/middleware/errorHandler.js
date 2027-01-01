'use strict';

const { validationResult } = require('express-validator');

/**
 * validate — Checks express-validator results.
 * Must be placed after the validator chain in routes.
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({
      error: 'VALIDATION_ERROR',
      message: 'Input validation failed.',
      details: errors.array().map((e) => ({ field: e.path, message: e.msg })),
    });
  }
  next();
};

/**
 * errorHandler — Global Express error handler.
 * Catches any error passed to next(err).
 */
const errorHandler = (err, req, res, _next) => {
  console.error('[ERROR]', err);

  // Duplicate SQLite constraint (UNIQUE violation)
  if (err.code === 'SQLITE_CONSTRAINT_UNIQUE' || (err.message && err.message.includes('UNIQUE constraint failed'))) {
    return res.status(409).json({
      error: 'DUPLICATE_CONTACT',
      message: 'Email or phone number is already in use.',
    });
  }

  const status = err.statusCode || err.status || 500;
  const message = err.message || 'An unexpected error occurred.';

  res.status(status).json({ error: 'SERVER_ERROR', message });
};

/**
 * notFound — 404 handler for unmatched routes.
 */
const notFound = (req, res) => {
  res.status(404).json({
    error: 'NOT_FOUND',
    message: `Route ${req.method} ${req.originalUrl} not found.`,
  });
};

module.exports = { validate, errorHandler, notFound };
