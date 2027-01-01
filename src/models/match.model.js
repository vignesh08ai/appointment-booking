'use strict';

const Database = require('better-sqlite3');
const path = require('path');

// ─── Singleton DB connection ──────────────────────────────────────────────────
let _db = null;

/**
 * Returns the singleton DB instance.
 * @param {string} [dbPath] - Optional path; defaults to DB_PATH env or './cricket.db'.
 *                            Pass ':memory:' in tests for full isolation.
 */
function getSingletonDb(dbPath) {
  if (!_db) {
    const resolvedPath = dbPath || process.env.DB_PATH || path.join(__dirname, '../../cricket.db');
    _db = new Database(resolvedPath);
    _db.pragma('journal_mode = WAL');
    _db.pragma('foreign_keys = ON');
  }
  return _db;
}

/**
 * Close and reset the singleton (call in test afterAll).
 */
function closeSingletonDb() {
  if (_db) {
    _db.close();
    _db = null;
  }
}

// ─── Schema & indexes ─────────────────────────────────────────────────────────
const VALID_FORMATS   = new Set(['Test', 'ODI', 'T20']);
const VALID_STATUSES  = new Set(['upcoming', 'live', 'completed']);
const DEFAULT_LIMIT   = 20;
const MAX_LIMIT       = 100;

function initializeDb(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS matches (
      match_id    INTEGER PRIMARY KEY AUTOINCREMENT,
      format      TEXT    NOT NULL CHECK(format IN ('Test','ODI','T20')),
      status      TEXT    NOT NULL CHECK(status IN ('upcoming','live','completed')),
      tournament  TEXT    NOT NULL,
      match_date  TEXT    NOT NULL,  -- ISO-8601 date YYYY-MM-DD
      team_home   TEXT    NOT NULL,
      team_away   TEXT    NOT NULL,
      venue       TEXT,
      created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );

    -- Composite indexes aligned with real query shapes (MAJOR-2)
    CREATE INDEX IF NOT EXISTS idx_matches_status_date
      ON matches(status, match_date, match_id);

    CREATE INDEX IF NOT EXISTS idx_matches_format_status_date
      ON matches(format, status, match_date, match_id);

    CREATE INDEX IF NOT EXISTS idx_matches_tournament_date
      ON matches(tournament, match_date, match_id);
  `);
}

// ─── Query helpers ────────────────────────────────────────────────────────────

/**
 * Builds a SELECT with fully-parameterised WHERE clause (BLOCKER-1).
 * Deterministic ORDER BY with stable tie-breaker (MAJOR-1, MAJOR-3).
 *
 * @param {{ format?, status?, tournament?, date?, limit?, offset? }} filters
 * @param {Database} db
 * @returns {{ matches: object[], pagination: object }}
 */
function findMatches(filters = {}, db) {
  const {
    format,
    status,
    tournament,
    date,
    limit: rawLimit = DEFAULT_LIMIT,
    offset: rawOffset = 0,
  } = filters;

  const limit  = Math.min(Math.max(1, Number(rawLimit)  || DEFAULT_LIMIT), MAX_LIMIT);
  const offset = Math.max(0, Number(rawOffset) || 0);

  const conditions = [];
  const params     = [];

  if (format) {
    conditions.push('format = ?');
    params.push(format);
  }
  if (status) {
    conditions.push('status = ?');
    params.push(status);
  }
  if (tournament) {
    // BLOCKER-1: LIKE binding via param, never interpolation
    conditions.push('tournament LIKE ?');
    params.push(`%${tournament}%`);
  }
  if (date) {
    conditions.push('match_date = ?');
    params.push(date);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  // MAJOR-3: live first, then upcoming, completed last (newest-first within completed)
  // MAJOR-1: match_id as final stable tie-breaker
  const orderBy = `
    ORDER BY
      CASE status WHEN 'live' THEN 0 WHEN 'upcoming' THEN 1 ELSE 2 END ASC,
      CASE WHEN status = 'completed' THEN match_date END DESC,
      CASE WHEN status != 'completed' THEN match_date END ASC,
      match_id ASC
  `;

  const rows = db.prepare(
    `SELECT * FROM matches ${where} ${orderBy} LIMIT ? OFFSET ?`
  ).all(...params, limit, offset);

  const total = db.prepare(
    `SELECT COUNT(*) AS cnt FROM matches ${where}`
  ).get(...params).cnt;

  return {
    matches: rows,
    pagination: { limit, offset, total },
  };
}

// ─── Seed (dev / test only) ───────────────────────────────────────────────────

/**
 * Inserts sample match rows.
 * MAJOR-4: throws in production so it can never run silently.
 * @param {Database} db
 */
function seedMatches(db) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('seedMatches() must not be called in production');
  }

  const insert = db.prepare(`
    INSERT INTO matches (format, status, tournament, match_date, team_home, team_away, venue)
    VALUES (@format, @status, @tournament, @match_date, @team_home, @team_away, @venue)
  `);

  const seedData = [
    { format: 'T20',  status: 'upcoming',  tournament: 'ICC World Cup',     match_date: '2025-07-10', team_home: 'India',     team_away: 'Pakistan',   venue: 'Eden Gardens' },
    { format: 'ODI',  status: 'upcoming',  tournament: 'ICC World Cup',     match_date: '2025-07-15', team_home: 'Australia', team_away: 'England',    venue: 'MCG' },
    { format: 'Test', status: 'live',      tournament: 'The Ashes',         match_date: '2025-07-01', team_home: 'England',   team_away: 'Australia',  venue: 'Lords' },
    { format: 'T20',  status: 'completed', tournament: 'IPL',               match_date: '2025-06-20', team_home: 'MI',        team_away: 'CSK',        venue: 'Wankhede' },
    { format: 'ODI',  status: 'completed', tournament: 'ICC World Cup',     match_date: '2025-06-18', team_home: 'NZ',        team_away: 'SA',         venue: 'Newlands' },
    { format: 'T20',  status: 'upcoming',  tournament: 'Big Bash League',   match_date: '2025-08-01', team_home: 'SYS',       team_away: 'MLS',        venue: 'SCG' },
    { format: 'Test', status: 'upcoming',  tournament: 'India vs England',  match_date: '2025-09-10', team_home: 'India',     team_away: 'England',    venue: 'Chepauk' },
    { format: 'T20',  status: 'live',      tournament: 'IPL',               match_date: '2025-07-02', team_home: 'RCB',       team_away: 'KKR',        venue: 'Chinnaswamy' },
    { format: 'ODI',  status: 'completed', tournament: 'The Ashes',         match_date: '2025-06-10', team_home: 'England',   team_away: 'Australia',  venue: 'Headingley' },
    { format: 'T20',  status: 'completed', tournament: 'Big Bash League',   match_date: '2025-06-05', team_home: 'BRS',       team_away: 'PRS',        venue: 'Gabba' },
  ];

  const seedAll = db.transaction((rows) => {
    for (const row of rows) insert.run(row);
  });

  seedAll(seedData);
}

module.exports = {
  getSingletonDb,
  closeSingletonDb,
  initializeDb,
  findMatches,
  seedMatches,
  DEFAULT_LIMIT,
  MAX_LIMIT,
  VALID_FORMATS,
  VALID_STATUSES,
};
