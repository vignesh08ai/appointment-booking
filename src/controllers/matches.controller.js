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
 *       limit       - number 1–100 (default 50)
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

"use strict";

const { findMatches } = require("../models/match.model");

// ---------------------------------------------------------------------------
// Allowed enum values (single source of truth shared with model DDL)
// ---------------------------------------------------------------------------

const VALID_FORMATS  = new Set(["Test", "ODI", "T20"]);
const VALID_STATUSES = new Set(["upcoming", "live", "completed"]);

// Simple ISO-8601 date pattern: YYYY-MM-DD
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------

/**
 * GET /api/matches
 *
 * Validates query parameters, delegates to the model, and returns a
 * structured JSON response.
 *
 * @param {import('express').Request}  req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function getMatches(req, res, next) {
  try {
    const { format, status, tournament, date, limit, offset } = req.query;

    // -----------------------------------------------------------------------
    // Input validation
    // -----------------------------------------------------------------------
    const errors = [];

    if (format !== undefined && !VALID_FORMATS.has(format)) {
      errors.push({
        param: "format",
        message: `Must be one of: ${[...VALID_FORMATS].join(", ")}`,
        received: format,
      });
    }

    if (status !== undefined && !VALID_STATUSES.has(status)) {
      errors.push({
        param: "status",
        message: `Must be one of: ${[...VALID_STATUSES].join(", ")}`,
        received: status,
      });
    }

    if (date !== undefined && !DATE_PATTERN.test(date)) {
      errors.push({
        param: "date",
        message: "Must be a valid date in YYYY-MM-DD format",
        received: date,
      });
    }

    if (limit !== undefined) {
      const n = Number(limit);
      if (!Number.isInteger(n) || n < 1 || n > 100) {
        errors.push({
          param: "limit",
          message: "Must be an integer between 1 and 100",
          received: limit,
        });
      }
    }

    if (offset !== undefined) {
      const n = Number(offset);
      if (!Number.isInteger(n) || n < 0) {
        errors.push({
          param: "offset",
          message: "Must be a non-negative integer",
          received: offset,
        });
      }
    }

    if (errors.length > 0) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "One or more query parameters are invalid",
          fields: errors,
        },
      });
    }

    // -----------------------------------------------------------------------
    // Fetch
    // -----------------------------------------------------------------------
    const result = findMatches({ format, status, tournament, date, limit, offset });

    return res.status(200).json({
      matches: result.matches,
      pagination: {
        total: result.total,
        limit: result.limit,
        offset: result.offset,
      },
    });
  } catch (err) {
    // Delegate to the Express error handler
    next(err);
  }
}

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

module.exports = { getMatches };
