/**
 * matches.controller.js
 *
 * REQ-M01 (Match Discovery) — HTTP controller layer.
 *
 * Handles:
 *   GET /api/matches
 *     Query params (all optional):
 *       format      - 'Test' | 'ODI' | 'T20'
 *       status      - 'upcoming' | 'live' | 'completed'
 *       tournament  - string (case-insensitive exact match)
 *       date        - 'YYYY-MM-DD'
 *       limit       - number 1–MAX_LIMIT (default DEFAULT_LIMIT)
 *       offset      - number ≥ 0   (default 0)
 *
 * Response 200:
 *   {
 *     "matches": [...],
 *     "pagination": { "total": N, "limit": N, "offset": N }
 *   }
 *
 * Response 400  — invalid query parameter values.
 * Response 500  — unexpected server error.
 */

'use strict';

const {
  getSingletonDb,
  initializeDb,
  findMatches,
  VALID_FORMATS,
  VALID_STATUSES,
  DEFAULT_LIMIT,
  MAX_LIMIT,
} = require('../models/match.model');

// Initialise schema once on first require (idempotent CREATE IF NOT EXISTS)
const _db = getSingletonDb();
initializeDb(_db);

// Simple ISO-8601 date pattern: YYYY-MM-DD
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------

/**
 * GET /api/matches
 * Query params: format, status, tournament, date, limit, offset
 *
 * @param {import('express').Request}  req
 * @param {import('express').Response} res
 */
function getMatches(req, res) {
  const fieldErrors = [];

  const { format, status, tournament, date } = req.query;
  let { limit, offset } = req.query;

  // --- format ---
  if (format !== undefined && !VALID_FORMATS.has(format)) {
    fieldErrors.push({
      path: 'format',
      message: `Must be one of: ${[...VALID_FORMATS].join(', ')}`,
    });
  }

  // --- status ---
  if (status !== undefined && !VALID_STATUSES.has(status)) {
    fieldErrors.push({
      path: 'status',
      message: `Must be one of: ${[...VALID_STATUSES].join(', ')}`,
    });
  }

  // --- date ---
  if (date !== undefined && !ISO_DATE_RE.test(date)) {
    fieldErrors.push({
      path: 'date',
      message: 'Must be a valid date in YYYY-MM-DD format',
    });
  }

  // --- limit ---
  if (limit !== undefined) {
    const n = Number(limit);
    if (!Number.isInteger(n) || n < 1 || n > MAX_LIMIT) {
      fieldErrors.push({
        path: 'limit',
        message: `Must be an integer between 1 and ${MAX_LIMIT}`,
      });
    } else {
      limit = n;
    }
  } else {
    limit = DEFAULT_LIMIT;
  }

  // --- offset ---
  if (offset !== undefined) {
    const n = Number(offset);
    if (!Number.isInteger(n) || n < 0) {
      fieldErrors.push({
        path: 'offset',
        message: 'Must be a non-negative integer',
      });
    } else {
      offset = n;
    }
  } else {
    offset = 0;
  }

  if (fieldErrors.length > 0) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid query parameters',
        fields: fieldErrors,
      },
    });
  }

  try {
    const result = findMatches(
      { format, status, tournament, date, limit, offset },
      _db,
    );

    return res.status(200).json(result);
  } catch (err) {
    console.error('[matches.controller] getMatches error:', err);
    return res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred',
      },
    });
  }
}

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

module.exports = { getMatches };
