'use strict';

/**
 * Global Express error-handling middleware.
 * Catches any error passed via next(err) and returns a consistent JSON structure.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const status = err.status || err.statusCode || 500;
  const code   = err.code   || 'INTERNAL_ERROR';
  const message = err.message || 'An unexpected error occurred.';

  if (process.env.NODE_ENV !== 'production') {
    console.error('[ErrorHandler]', err);
  }

  res.status(status).json({ code, message });
}

module.exports = { errorHandler };
