'use strict';

/**
 * matchRoutes.js — REQ-M01 (Match Discovery)
 *
 * Mount this router in server.js / app.js:
 *   const matchRoutes = require('./routes/matchRoutes');
 *   app.use('/api/matches', matchRoutes);
 *
 * Endpoints registered here:
 *   GET /api/matches            – list / filter matches (public)
 *   GET /api/matches/:id        – get a single match by id (public)
 */

const express = require('express');
const router  = express.Router();
const { listMatches, getMatchById } = require('../controllers/matchController');

/**
 * GET /api/matches
 *
 * Query params (all optional):
 *   status      – upcoming | live | completed
 *   format      – Test | ODI | T20
 *   tournament  – partial text search (case-insensitive)
 *   date        – YYYY-MM-DD  (UTC day boundary)
 *   page        – integer >= 1 (default 1)
 *   limit       – integer 1-100 (default 20)
 *
 * Response 200:
 * {
 *   "success": true,
 *   "data": {
 *     "matches": [ { id, title, team1, team2, format, tournament,
 *                    status, start_date, venue, result } ],
 *     "pagination": { total, page, limit, totalPages }
 *   }
 * }
 *
 * Response 400 (invalid filter values):
 * { "success": false, "errors": ["..."] }
 */
router.get('/', listMatches);

/**
 * GET /api/matches/:id
 *
 * Path param:
 *   id – positive integer
 *
 * Response 200:
 * { "success": true, "data": { "match": { ... } } }
 *
 * Response 400: invalid id format
 * Response 404: no match with that id
 */
router.get('/:id', getMatchById);

module.exports = router;
