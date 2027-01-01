'use strict';

/**
 * Sends a standardised success response.
 *
 * @param {import('express').Response} res
 * @param {object} options
 * @param {*}      options.data       - Payload to return
 * @param {string} [options.message]  - Human-readable message
 * @param {number} [options.status]   - HTTP status code (default 200)
 * @param {object} [options.meta]     - Extra metadata (pagination, etc.)
 */
const sendSuccess = (res, { data = null, message = 'Success', status = 200, meta = null } = {}) => {
  const body = { success: true, message };
  if (data !== null) body.data = data;
  if (meta !== null) body.meta = meta;
  return res.status(status).json(body);
};

/**
 * Sends a standardised error response.
 *
 * @param {import('express').Response} res
 * @param {object} options
 * @param {string} options.message       - Human-readable error message
 * @param {number} [options.status]      - HTTP status code (default 500)
 * @param {string} [options.code]        - Machine-readable error code
 * @param {Array}  [options.details]     - Validation details array
 * @param {string} [options.correlationId]
 */
const sendError = (
  res,
  { message = 'Internal Server Error', status = 500, code = 'INTERNAL_ERROR', details = null, correlationId = null } = {}
) => {
  const body = {
    success: false,
    error: { code, message },
  };
  if (details) body.error.details = details;
  if (correlationId) body.error.correlationId = correlationId;
  return res.status(status).json(body);
};

/**
 * Builds a pagination meta object.
 *
 * @param {number} total
 * @param {number} page
 * @param {number} pageSize
 * @returns {{ total, page, pageSize, totalPages, hasNextPage, hasPrevPage }}
 */
const buildPaginationMeta = (total, page, pageSize) => ({
  total,
  page,
  pageSize,
  totalPages: Math.ceil(total / pageSize),
  hasNextPage: page * pageSize < total,
  hasPrevPage: page > 1,
});

module.exports = { sendSuccess, sendError, buildPaginationMeta };
