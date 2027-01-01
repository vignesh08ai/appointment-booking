'use strict';

/**
 * seedMatches.js — REQ-M01 (Match Discovery)
 *
 * Seeds the `matches` table with representative fixtures covering:
 *   - All three statuses : upcoming, live, completed
 *   - All three formats  : Test, ODI, T20
 *   - Multiple tournaments
 *   - Spread across several calendar dates
 *
 * Usage:
 *   node backend/seeders/seedMatches.js
 *
 * Requires Sequelize to be initialised and the `matches` table to exist.
 * Set DATABASE_URL (or let config/database.js fall back to SQLite default)
 * before running.
 */

// ─── Bootstrap ────────────────────────────────────────────────────────────────
// Support running from project root OR from backend/
const path = require('path');

let sequelize;
let Match;

try {
  // If a db/index pattern exists (models/index.js exporting { sequelize, Match })
  const db = require(path.join(__dirname, '../models/index'));
  sequelize = db.sequelize;
  Match     = db.Match;
} catch (_) {
  // Fallback: plain Sequelize + model factory pattern
  const { Sequelize } = require('sequelize');
  const dbPath = process.env.DB_PATH || path.join(__dirname, '../../database.sqlite');
  sequelize = new Sequelize({ dialect: 'sqlite', storage: dbPath, logging: false });
  const defineMatch = require(path.join(__dirname, '../models/Match'));
  Match = defineMatch(sequelize);
}

// ─── Seed Data ────────────────────────────────────────────────────────────────

const now  = new Date();
const days = (n) => new Date(now.getTime() + n * 24 * 60 * 60 * 1000);

const MATCHES = [
  // ── Upcoming ──────────────────────────────────────────────────────────────
  {
    title:      'India vs Australia – 1st Test',
    team1:      'India',
    team2:      'Australia',
    format:     'Test',
    tournament: 'Border-Gavaskar Trophy 2025',
    status:     'upcoming',
    start_date: days(5),
    venue:      'Wankhede Stadium, Mumbai',
    result:     null,
  },
  {
    title:      'England vs New Zealand – 2nd ODI',
    team1:      'England',
    team2:      'New Zealand',
    format:     'ODI',
    tournament: 'England vs New Zealand Series 2025',
    status:     'upcoming',
    start_date: days(3),
    venue:      "Lord's, London",
    result:     null,
  },
  {
    title:      'Pakistan vs South Africa – T20 Final',
    team1:      'Pakistan',
    team2:      'South Africa',
    format:     'T20',
    tournament: 'ICC T20 World Cup 2025',
    status:     'upcoming',
    start_date: days(10),
    venue:      'Dubai International Stadium',
    result:     null,
  },
  {
    title:      'Sri Lanka vs West Indies – 3rd ODI',
    team1:      'Sri Lanka',
    team2:      'West Indies',
    format:     'ODI',
    tournament: 'Sri Lanka vs West Indies ODI Series 2025',
    status:     'upcoming',
    start_date: days(7),
    venue:      'R. Premadasa Stadium, Colombo',
    result:     null,
  },
  {
    title:      'Bangladesh vs Afghanistan – T20I',
    team1:      'Bangladesh',
    team2:      'Afghanistan',
    format:     'T20',
    tournament: 'ICC T20 World Cup 2025',
    status:     'upcoming',
    start_date: days(8),
    venue:      'Arnos Vale Ground, St. Vincent',
    result:     null,
  },

  // ── Live ──────────────────────────────────────────────────────────────────
  {
    title:      'South Africa vs Zimbabwe – 2nd Test',
    team1:      'South Africa',
    team2:      'Zimbabwe',
    format:     'Test',
    tournament: 'South Africa vs Zimbabwe Test Series 2025',
    status:     'live',
    start_date: days(-1),
    venue:      'Newlands Cricket Ground, Cape Town',
    result:     null,
  },
  {
    title:      'Australia vs Pakistan – 1st T20I',
    team1:      'Australia',
    team2:      'Pakistan',
    format:     'T20',
    tournament: 'Australia vs Pakistan T20I Series 2025',
    status:     'live',
    start_date: days(0),
    venue:      'Sydney Cricket Ground',
    result:     null,
  },

  // ── Completed ─────────────────────────────────────────────────────────────
  {
    title:      'India vs England – 1st ODI',
    team1:      'India',
    team2:      'England',
    format:     'ODI',
    tournament: 'India vs England ODI Series 2025',
    status:     'completed',
    start_date: days(-5),
    venue:      'Eden Gardens, Kolkata',
    result:     'India won by 54 runs',
  },
  {
    title:      'New Zealand vs Sri Lanka – 1st Test',
    team1:      'New Zealand',
    team2:      'Sri Lanka',
    format:     'Test',
    tournament: 'New Zealand vs Sri Lanka Test Series 2025',
    status:     'completed',
    start_date: days(-10),
    venue:      'Basin Reserve, Wellington',
    result:     'Match drawn',
  },
  {
    title:      'West Indies vs Ireland – T20 Group Game',
    team1:      'West Indies',
    team2:      'Ireland',
    format:     'T20',
    tournament: 'ICC T20 World Cup 2025',
    status:     'completed',
    start_date: days(-3),
    venue:      'Providence Stadium, Guyana',
    result:     'West Indies won by 8 wickets',
  },
  {
    title:      'Australia vs New Zealand – 3rd ODI',
    team1:      'Australia',
    team2:      'New Zealand',
    format:     'ODI',
    tournament: 'Chappell-Hadlee Trophy 2025',
    status:     'completed',
    start_date: days(-7),
    venue:      'MCG, Melbourne',
    result:     'New Zealand won by 3 wickets',
  },
];

// ─── Run ──────────────────────────────────────────────────────────────────────

async function seed() {
  try {
    // Ensure the table exists (safe for dev/CI; use migrations in production)
    await sequelize.authenticate();
    await Match.sync({ alter: true });

    // Idempotent: upsert by title to avoid duplicate rows on re-runs
    let created = 0;
    let skipped = 0;
    for (const m of MATCHES) {
      const [, wasCreated] = await Match.findOrCreate({
        where:    { title: m.title },
        defaults: m,
      });
      wasCreated ? created++ : skipped++;
    }

    console.log(`✅  Seed complete: ${created} created, ${skipped} already existed.`);
    process.exit(0);
  } catch (err) {
    console.error('❌  Seed failed:', err.message);
    process.exit(1);
  }
}

seed();
