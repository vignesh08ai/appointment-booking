'use strict';

const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

let _db = null;

/**
 * Returns the singleton SQLite database instance.
 * Creates the DB file and runs schema DDL on first call.
 */
function getDb() {
  if (_db) return _db;

  const dbPath = process.env.DB_PATH || path.join(__dirname, '../../data/app.db');
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  _db = new Database(dbPath);
  _db.pragma('journal_mode = WAL');
  _db.pragma('foreign_keys = ON');
  initSchema(_db);
  return _db;
}

/**
 * Creates all tables if they do not exist.
 * Called once on startup.
 */
function initSchema(db) {
  db.exec(`
    -- Patients
    CREATE TABLE IF NOT EXISTS patients (
      id          TEXT PRIMARY KEY,
      name        TEXT NOT NULL,
      age         INTEGER NOT NULL CHECK(age > 0 AND age < 130),
      email       TEXT NOT NULL,
      phone       TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      preferred_notification_channel TEXT NOT NULL DEFAULT 'EMAIL',
      created_at  TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_patients_email ON patients(email);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_patients_phone ON patients(phone);

    -- Revoked tokens (for logout)
    CREATE TABLE IF NOT EXISTS revoked_tokens (
      jti        TEXT PRIMARY KEY,
      revoked_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Doctors
    CREATE TABLE IF NOT EXISTS doctors (
      id          TEXT PRIMARY KEY,
      display_name TEXT NOT NULL,
      specialty   TEXT NOT NULL,
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_doctors_specialty ON doctors(specialty);

    -- Slots
    CREATE TABLE IF NOT EXISTS slots (
      id          TEXT PRIMARY KEY,
      doctor_id   TEXT NOT NULL REFERENCES doctors(id),
      start_time  TEXT NOT NULL,
      end_time    TEXT NOT NULL,
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_slots_doctor_start ON slots(doctor_id, start_time);

    -- Appointments
    CREATE TABLE IF NOT EXISTS appointments (
      id          TEXT PRIMARY KEY,
      patient_id  TEXT NOT NULL REFERENCES patients(id),
      doctor_id   TEXT NOT NULL REFERENCES doctors(id),
      slot_id     TEXT NOT NULL REFERENCES slots(id),
      status      TEXT NOT NULL DEFAULT 'CONFIRMED'
                    CHECK(status IN ('CONFIRMED','CANCELED','RESCHEDULED')),
      created_at  TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_appointments_slot_confirmed
      ON appointments(slot_id)
      WHERE status = 'CONFIRMED';

    -- Notification log
    CREATE TABLE IF NOT EXISTS notification_log (
      id              TEXT PRIMARY KEY,
      appointment_id  TEXT NOT NULL REFERENCES appointments(id),
      type            TEXT NOT NULL CHECK(type IN ('CONFIRMATION','REMINDER')),
      channel         TEXT NOT NULL CHECK(channel IN ('EMAIL','SMS')),
      recipient       TEXT NOT NULL,
      status          TEXT NOT NULL DEFAULT 'PENDING'
                        CHECK(status IN ('PENDING','SENT','FAILED')),
      error_message   TEXT,
      sent_at         TEXT,
      created_at      TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_notif_appointment ON notification_log(appointment_id, type);
  `);
}

/**
 * Closes the DB connection. Used in tests for clean teardown.
 */
function closeDb() {
  if (_db) {
    _db.close();
    _db = null;
  }
}

module.exports = { getDb, closeDb };
