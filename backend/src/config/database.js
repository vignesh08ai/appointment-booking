'use strict';

const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');
const { appConfig } = require('./app');
const logger = require('../utils/logger');

let _db = null;

/**
 * Returns the singleton SQLite database instance.
 * @returns {Database.Database}
 */
const getDb = () => {
  if (!_db) {
    throw new Error('Database not initialised. Call initDb() first.');
  }
  return _db;
};

/**
 * Initialises the SQLite database, runs PRAGMA settings, and creates the
 * schema if it does not exist yet.
 */
const initDb = async () => {
  const dbPath = path.resolve(appConfig.db.path);
  const dbDir = path.dirname(dbPath);

  // Ensure the data directory exists
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  _db = new Database(dbPath, {
    verbose: appConfig.env === 'development' ? logger.debug.bind(logger) : null,
  });

  // Performance & safety PRAGMAs
  _db.pragma('journal_mode = WAL');
  _db.pragma('foreign_keys = ON');
  _db.pragma('synchronous = NORMAL');
  _db.pragma('cache_size = -32000'); // 32 MB
  _db.pragma('temp_store = memory');

  await runMigrations(_db);

  logger.info(`Database initialised: ${dbPath}`);
  return _db;
};

/**
 * Runs embedded SQL migrations in order.
 * @param {Database.Database} db
 */
const runMigrations = async (db) => {
  const migrationsDir = path.resolve(__dirname, '../../migrations');

  if (!fs.existsSync(migrationsDir)) {
    logger.warn('No migrations directory found — skipping migrations');
    return;
  }

  // Ensure migrations tracking table exists
  db.exec(`
    CREATE TABLE IF NOT EXISTS _migrations (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      filename  TEXT    NOT NULL UNIQUE,
      run_at    TEXT    NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const applied = new Set(
    db
      .prepare('SELECT filename FROM _migrations ORDER BY id')
      .all()
      .map((r) => r.filename)
  );

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const insertMigration = db.prepare(
    'INSERT INTO _migrations (filename) VALUES (?)'
  );

  for (const file of files) {
    if (applied.has(file)) continue;

    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    logger.info(`Running migration: ${file}`);

    db.transaction(() => {
      db.exec(sql);
      insertMigration.run(file);
    })();
  }
};

/**
 * Closes the database connection (used in tests).
 */
const closeDb = () => {
  if (_db) {
    _db.close();
    _db = null;
  }
};

module.exports = { getDb, initDb, closeDb };
