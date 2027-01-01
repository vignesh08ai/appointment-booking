/**
 * matches.route.js
 *
 * REQ-M01 (Match Discovery) — Express router.
 *
 * Mount in your main app entry-point:
 *
 *   const matchesRouter = require('./routes/matches.route');
 *   app.use('/api/matches', matchesRouter);
 *
 * Routes exposed:
 *   GET /api/matches   → browse / filter matches
 */

"use strict";

const { Router } = require("express");
const { getMatches } = require("../controllers/matches.controller");

const router = Router();

/**
 * GET /api/matches
 *
 * Browse upcoming, live, and completed cricket matches.
 *
 * Query parameters (all optional):
 *   format      {string}  'Test' | 'ODI' | 'T20'
 *   status      {string}  'upcoming' | 'live' | 'completed'
 *   tournament  {string}  e.g. 'IPL 2025'
 *   date        {string}  'YYYY-MM-DD'
 *   limit       {number}  1-100 (default 50)
 *   offset      {number}  >= 0  (default 0)
 *
 * Responses:
 *   200  { matches: [...], pagination: { total, limit, offset } }
 *   400  { error: { code, message, fields: [...] } }
 *   500  { error: { code, message } }
 */
router.get("/", getMatches);

module.exports = router;
