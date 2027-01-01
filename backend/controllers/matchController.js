'use strict';

/**
 * matchController.js — REQ-M01 (Match Discovery)
 *
 * Exposes:
 *   listMatches  GET /api/matches
 *   getMatch     GET /api/matches/:id
 *
 * Supported query parameters for listMatches:
 *   status      – "upcoming" | "live" | "completed"
 *   format      – "Test" | "ODI" | "T20"
 *   tournament  – partial, case-insensitive string match
 *   date        – ISO-8601 calendar date (YYYY-MM-DD); returns matches whose
 *                 start_date falls on that day (server UTC)
 *   page        – page number (default 1, min 1)
 *   limit       – items per page (default 20, max 100)
 */

const { Op } = require('sequelize');

// Dynamically resolve the Match model so this controller works whether
// Sequelize is initialized via a db.js index or passed in directly.
let Match;
const getMatch = () => {
  if (!Match) {
    // Lazy-load to avoid circular-dependency issues at startup
    Match = require('../models/Match');
    if (Match && typeof Match === 'object' && Match.findAll === undefined) {
      // Pattern: models/index.js exports { Match: <SequelizeModel> }
      Match = Match.Match || Match.default || Match;
    }
  }
  return Match;
};

/* ------------------------------------------------------------------ */
/* Helpers                                                              */
/* ------------------------------------------------------------------ */

const VALID_STATUSES  = ['upcoming', 'live', 'completed'];
const VALID_FORMATS   = ['Test', 'ODI', 'T20'];
const DEFAULT_PAGE    = 1;
const DEFAULT_LIMIT   = 20;
const MAX_LIMIT       = 100;

/**
 * Build a Sequelize WHERE clause from validated query params.
 * Returns { where, errors } — errors is [] when all params are valid.
 */
function buildWhereClause({ status, format, tournament, date }) {
  const where  = {};
  const errors = [];

  if (status !== undefined) {
    if (!VALID_STATUSES.includes(status)) {
      errors.push(`status must be one of: ${VALID_STATUSES.join(', ')}`);
    } else {
      where.status = status;
    }
  }

  if (format !== undefined) {
    if (!VALID_FORMATS.includes(format)) {
      errors.push(`format must be one of: ${VALID_FORMATS.join(', ')}`);
    } else {
      where.format = format;
    }
  }

  if (tournament !== undefined && tournament.trim() !== '') {
    where.tournament = { [Op.like]: `%${tournament.trim()}%` };
  }

  if (date !== undefined) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date))) {
      errors.push('Invalid date format. Expected YYYY-MM-DD.');
    } else {
      const dayStart = new Date(`${date}T00:00:00.000Z`);
      const dayEnd   = new Date(`${date}T23:59:59.999Z`);
      where.start_date = { [Op.between]: [dayStart, dayEnd] };
    }
  }

  return { where, errors };
}

/**
 * Parse and clamp pagination params.
 */
function parsePagination({ page, limit }) {
  const p = Math.max(DEFAULT_PAGE, parseInt(page, 10)  || DEFAULT_PAGE);
  const l = Math.min(MAX_LIMIT,   parseInt(limit, 10)  || DEFAULT_LIMIT);
  return { page: p, limit: l, offset: (p - 1) * l };
}

/* ------------------------------------------------------------------ */
/* Handlers                                                             */
/* ------------------------------------------------------------------ */

/**
 * GET /api/matches
 * Returns a paginated, filtered list of matches.
 */
async function listMatches(req, res, next) {
  try {
    const { status, format, tournament, date } = req.query;
    const page  = Math.max(1,   parseInt(req.query.page,  10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));

    const { where, errors } = buildWhereClause({ status, format, tournament, date });
    if (errors.length > 0) {
      return res.status(400).json({ success: false, errors });
    }

    const { page: currentPage, limit: perPage, offset } = parsePagination({ page, limit });

    const MatchModel = getMatch();
    const { count, rows } = await MatchModel.findAndCountAll({
      where,
      order: [['start_date', 'ASC']],
      limit:  perPage,
      offset,
      attributes: ['id', 'title', 'team1', 'team2', 'format', 'tournament',
                   'status', 'start_date', 'venue', 'result'],
    });

    return res.status(200).json({
      success: true,
      data: {
        matches:     rows,
        pagination: {
          total:       count,
          page:        currentPage,
          limit:       perPage,
          totalPages:  Math.ceil(count / perPage),
        },
      },
    });
  } catch (err) {
    if (!err.status) err.status = 500;
    next(err);
  }
}

/**
 * GET /api/matches/:id
 * Returns a single match by primary key.
 */
async function getMatchById(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id || id < 1) {
      return res.status(400).json({ success: false, errors: ['id must be a positive integer'] });
    }

    const MatchModel = getMatch();
    const match = await MatchModel.findByPk(id);

    if (!match) {
      return res.status(404).json({ success: false, errors: [`Match with id ${id} not found`] });
    }

    return res.status(200).json({ success: true, data: { match } });
  } catch (err) {
    if (!err.status) err.status = 500;
    next(err);
  }
}

module.exports = { listMatches, getMatchById };
