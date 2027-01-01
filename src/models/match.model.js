/**
 * match.model.js
 *
 * REQ-M01 (Match Discovery) — data model layer.
 *
 * Provides:
 *  - createMatchesTable()  : ensures the matches table exists (SQLite DDL)
 *  - findMatches(filters)  : returns matches filtered by format, tournament, date,
 *                            and/or status (upcoming | live | completed).
 *
 * Database: SQLite via the `better-sqlite3` package (zero-config, file-based,
 * appropriate for a lightweight open-source DB as per project constraints).
 *
 * The DB file path is read from process.env.DB_PATH (default: ./data/cricket.db).
 */

"use strict";

const Database = require("better-sqlite3");
const path = require("path");

// ---------------------------------------------------------------------------
// DB connection (lazy singleton)
// ---------------------------------------------------------------------------

let _db = null;

/**
 * Returns (and lazily creates) the shared SQLite database connection.
 * Calling code can override the path via DB_PATH env var; useful in tests.
 */
function getDb() {
  if (!_db) {
    const dbPath =
      process.env.DB_PATH || path.join(__dirname, "..", "..", "data", "cricket.db");
    _db = new Database(dbPath);
    _db.pragma("journal_mode = WAL"); // better concurrency
    _db.pragma("foreign_keys = ON");
  }
  return _db;
}

// ---------------------------------------------------------------------------
// DDL — create table if not exists
// ---------------------------------------------------------------------------

/**
 * Creates the `matches` table when it does not already exist.
 * Should be called once at application startup.
 */
function createMatchesTable() {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS matches (
      id          TEXT PRIMARY KEY,           -- UUID / slug
      title       TEXT NOT NULL,              -- e.g. "India vs Australia"
      format      TEXT NOT NULL               -- 'Test' | 'ODI' | 'T20'
                    CHECK(format IN ('Test', 'ODI', 'T20')),
      status      TEXT NOT NULL               -- 'upcoming' | 'live' | 'completed'
                    CHECK(status IN ('upcoming', 'live', 'completed')),
      tournament  TEXT,                       -- e.g. "IPL 2025", "ICC World Cup"
      match_date  TEXT NOT NULL,              -- ISO-8601 date: 'YYYY-MM-DD'
      venue       TEXT,
      team_home   TEXT NOT NULL,
      team_away   TEXT NOT NULL,
      created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
  `);

  // Index the three most common filter columns for fast lookups.
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_matches_format     ON matches(format);
    CREATE INDEX IF NOT EXISTS idx_matches_status     ON matches(status);
    CREATE INDEX IF NOT EXISTS idx_matches_match_date ON matches(match_date);
    CREATE INDEX IF NOT EXISTS idx_matches_tournament ON matches(tournament);
  `);
}

// ---------------------------------------------------------------------------
// Query helpers
// ---------------------------------------------------------------------------

/**
 * Finds matches that satisfy ALL provided filter criteria (AND semantics).
 *
 * @param {object} [filters]
 * @param {string}   [filters.format]     - 'Test' | 'ODI' | 'T20'
 * @param {string}   [filters.status]     - 'upcoming' | 'live' | 'completed'
 * @param {string}   [filters.tournament] - exact match (case-insensitive)
 * @param {string}   [filters.date]       - ISO-8601 date 'YYYY-MM-DD' to match match_date
 * @param {number}   [filters.limit]      - max rows to return (default 50, max 100)
 * @param {number}   [filters.offset]     - rows to skip for pagination (default 0)
 *
 * @returns {{ matches: object[], total: number, limit: number, offset: number }}
 */
function findMatches(filters = {}) {
  const db = getDb();

  const { format, status, tournament, date } = filters;
  const limit = Math.min(Number(filters.limit) || 50, 100);
  const offset = Math.max(Number(filters.offset) || 0, 0);

  const conditions = [];
  const params = {};

  if (format) {
    conditions.push("format = :format");
    params.format = format;
  }
  if (status) {
    conditions.push("status = :status");
    params.status = status;
  }
  if (tournament) {
    conditions.push("LOWER(tournament) = LOWER(:tournament)");
    params.tournament = tournament;
  }
  if (date) {
    conditions.push("match_date = :date");
    params.date = date;
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  // Count for pagination metadata
  const totalRow = db
    .prepare(`SELECT COUNT(*) AS total FROM matches ${where}`)
    .get(params);

  // Paginated results — default sort: status priority then date
  const rows = db
    .prepare(
      `SELECT
         id, title, format, status, tournament,
         match_date, venue, team_home, team_away,
         created_at, updated_at
       FROM matches
       ${where}
       ORDER BY
         CASE status WHEN 'live' THEN 1 WHEN 'upcoming' THEN 2 ELSE 3 END,
         match_date ASC,
         id ASC
       LIMIT :limit OFFSET :offset`
    )
    .all({ ...params, limit, offset });

  return {
    matches: rows,
    total: totalRow.total,
    limit,
    offset,
  };
}

// ---------------------------------------------------------------------------
// Seed helper (for development / testing only)
// ---------------------------------------------------------------------------

/**
 * Inserts a batch of sample matches (idempotent via INSERT OR IGNORE).
 * Not called in production; available for tests and local dev.
 *
 * @param {object[]} matchRows
 */
function seedMatches(matchRows) {
  const db = getDb();
  const insert = db.prepare(`
    INSERT OR IGNORE INTO matches
      (id, title, format, status, tournament, match_date, venue, team_home, team_away)
    VALUES
      (:id, :title, :format, :status, :tournament, :match_date, :venue, :team_home, :team_away)
  `);

  const insertMany = db.transaction((rows) => {
    for (const row of rows) {
      insert.run(row);
    }
  });

  insertMany(matchRows);
}

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

module.exports = { getDb, createMatchesTable, findMatches, seedMatches };
