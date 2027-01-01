'use strict';

/**
 * migrate.js — Creates all tables and seeds sample data.
 * Run with: npm run db:migrate
 */

require('dotenv').config();

const db = require('../config/database');

console.log('Running database migration…');

db.exec(`
  -- ─────────────────────────────────────────────
  -- PATIENTS
  -- ─────────────────────────────────────────────
  CREATE TABLE IF NOT EXISTS patients (
    id          TEXT    PRIMARY KEY,
    name        TEXT    NOT NULL,
    age         INTEGER NOT NULL CHECK (age > 0 AND age < 150),
    email       TEXT    NOT NULL UNIQUE COLLATE NOCASE,
    phone       TEXT    NOT NULL UNIQUE,
    password_hash TEXT  NOT NULL,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  -- ─────────────────────────────────────────────
  -- DOCTORS
  -- ─────────────────────────────────────────────
  CREATE TABLE IF NOT EXISTS doctors (
    id          TEXT    PRIMARY KEY,
    name        TEXT    NOT NULL,
    specialty   TEXT    NOT NULL,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  -- ─────────────────────────────────────────────
  -- SLOTS
  -- status: 'available' | 'booked'
  -- Unique constraint prevents duplicate slots per doctor+time
  -- ─────────────────────────────────────────────
  CREATE TABLE IF NOT EXISTS slots (
    id          TEXT    PRIMARY KEY,
    doctor_id   TEXT    NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
    start_time  TEXT    NOT NULL,  -- ISO 8601 UTC string
    status      TEXT    NOT NULL DEFAULT 'available'
                        CHECK (status IN ('available', 'booked')),
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    UNIQUE (doctor_id, start_time)
  );

  CREATE INDEX IF NOT EXISTS idx_slots_doctor_status
    ON slots (doctor_id, status, start_time);

  -- ─────────────────────────────────────────────
  -- APPOINTMENTS
  -- status: 'booked' | 'cancelled' | 'rescheduled'
  -- slot_id is unique — only one active appointment per slot
  -- ─────────────────────────────────────────────
  CREATE TABLE IF NOT EXISTS appointments (
    id              TEXT    PRIMARY KEY,
    patient_id      TEXT    NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    doctor_id       TEXT    NOT NULL REFERENCES doctors(id),
    slot_id         TEXT    NOT NULL REFERENCES slots(id),
    scheduled_time  TEXT    NOT NULL,  -- denormalised from slot.start_time for query convenience
    status          TEXT    NOT NULL DEFAULT 'booked'
                            CHECK (status IN ('booked', 'cancelled', 'rescheduled')),
    created_at      TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at      TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_appointments_patient
    ON appointments (patient_id, status, scheduled_time);

  -- Partial unique index: only one active (booked/rescheduled) appointment per slot
  CREATE UNIQUE INDEX IF NOT EXISTS idx_appointments_slot_active
    ON appointments (slot_id)
    WHERE status IN ('booked', 'rescheduled');

  -- ─────────────────────────────────────────────
  -- NOTIFICATIONS
  -- type: 'confirmation' | 'reminder'
  -- status: 'pending' | 'sent' | 'failed'
  -- ─────────────────────────────────────────────
  CREATE TABLE IF NOT EXISTS notifications (
    id              TEXT    PRIMARY KEY,
    appointment_id  TEXT    NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    type            TEXT    NOT NULL CHECK (type IN ('confirmation', 'reminder')),
    channel         TEXT    NOT NULL CHECK (channel IN ('email', 'sms')),
    destination     TEXT    NOT NULL,
    status          TEXT    NOT NULL DEFAULT 'pending'
                            CHECK (status IN ('pending', 'sent', 'failed')),
    created_at      TEXT    NOT NULL DEFAULT (datetime('now')),
    sent_at         TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_notifications_appointment
    ON notifications (appointment_id, type, status);
`);

console.log('Schema created successfully.');

// ─────────────────────────────────────────────
// SEED DATA
// ─────────────────────────────────────────────
const { v4: uuidv4 } = require('uuid');

const existingDoctors = db.prepare('SELECT COUNT(*) AS cnt FROM doctors').get();
if (existingDoctors.cnt > 0) {
  console.log('Seed data already present — skipping seed.');
  process.exit(0);
}

console.log('Seeding doctors and slots…');

const doctors = [
  { id: uuidv4(), name: 'Dr. Alice Chen',     specialty: 'Cardiology' },
  { id: uuidv4(), name: 'Dr. Brian Patel',    specialty: 'Cardiology' },
  { id: uuidv4(), name: 'Dr. Clara Voss',     specialty: 'Dermatology' },
  { id: uuidv4(), name: 'Dr. Daniel Moore',   specialty: 'Neurology' },
  { id: uuidv4(), name: 'Dr. Eva Torres',     specialty: 'Orthopedics' },
  { id: uuidv4(), name: 'Dr. Frank Liu',      specialty: 'Pediatrics' },
  { id: uuidv4(), name: 'Dr. Grace Kim',      specialty: 'General Practice' },
  { id: uuidv4(), name: 'Dr. Henry Osei',     specialty: 'Psychiatry' },
];

const insertDoctor = db.prepare(
  'INSERT INTO doctors (id, name, specialty) VALUES (?, ?, ?)'
);

const insertSlot = db.prepare(
  'INSERT INTO slots (id, doctor_id, start_time) VALUES (?, ?, ?)'
);

const seedAll = db.transaction(() => {
  for (const doc of doctors) {
    insertDoctor.run(doc.id, doc.name, doc.specialty);

    // Generate slots: 3 slots per day for the next 14 days
    const slotTimes = ['09:00', '11:00', '14:00'];
    for (let dayOffset = 1; dayOffset <= 14; dayOffset++) {
      const date = new Date();
      date.setDate(date.getDate() + dayOffset);
      const dateStr = date.toISOString().split('T')[0];

      for (const time of slotTimes) {
        const startTime = `${dateStr}T${time}:00.000Z`;
        insertSlot.run(uuidv4(), doc.id, startTime);
      }
    }
  }
});

seedAll();

console.log(`Seeded ${doctors.length} doctors with 42 slots each.`);
console.log('Migration complete.');
process.exit(0);
