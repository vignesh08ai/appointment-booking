'use strict';

/**
 * Seed script – populates doctors and their available slots for the next 30 days.
 * Run: npm run seed
 */

require('dotenv').config();
const { v4: uuidv4 } = require('uuid');
const { getDb, closeDb } = require('./database');

const DOCTORS = [
  { display_name: 'Dr. Alice Carter',   specialty: 'Cardiology'    },
  { display_name: 'Dr. Bob Singh',      specialty: 'Cardiology'    },
  { display_name: 'Dr. Clara Mendez',   specialty: 'Dermatology'   },
  { display_name: 'Dr. David Park',     specialty: 'Dermatology'   },
  { display_name: 'Dr. Eva Thomas',     specialty: 'Neurology'     },
  { display_name: 'Dr. Frank Liu',      specialty: 'Neurology'     },
  { display_name: 'Dr. Grace Okafor',   specialty: 'Orthopedics'   },
  { display_name: 'Dr. Henry Walsh',    specialty: 'Orthopedics'   },
  { display_name: 'Dr. Irene Santos',   specialty: 'Pediatrics'    },
  { display_name: 'Dr. James Nguyen',   specialty: 'General Practice' },
];

/** Slot start hours (24h format) – two sessions per day */
const SLOT_HOURS = [9, 10, 11, 14, 15, 16];

function generateSlotsForDoctor(doctorId) {
  const slots = [];
  const now = new Date();
  for (let dayOffset = 1; dayOffset <= 30; dayOffset++) {
    const date = new Date(now);
    date.setUTCDate(date.getUTCDate() + dayOffset);
    const dayOfWeek = date.getUTCDay();
    // Skip weekends
    if (dayOfWeek === 0 || dayOfWeek === 6) continue;

    for (const hour of SLOT_HOURS) {
      const start = new Date(date);
      start.setUTCHours(hour, 0, 0, 0);
      const end = new Date(start);
      end.setUTCMinutes(end.getUTCMinutes() + 30);
      slots.push({
        id: uuidv4(),
        doctor_id: doctorId,
        start_time: start.toISOString(),
        end_time: end.toISOString(),
      });
    }
  }
  return slots;
}

function run() {
  const db = getDb();

  // Clear existing seed data (idempotent reseed)
  db.exec(`
    DELETE FROM notification_log;
    DELETE FROM appointments;
    DELETE FROM slots;
    DELETE FROM doctors;
  `);

  const insertDoctor = db.prepare(
    `INSERT INTO doctors (id, display_name, specialty) VALUES (?, ?, ?)`
  );
  const insertSlot = db.prepare(
    `INSERT INTO slots (id, doctor_id, start_time, end_time) VALUES (?, ?, ?, ?)`
  );

  const seedAll = db.transaction(() => {
    for (const doc of DOCTORS) {
      const id = uuidv4();
      insertDoctor.run(id, doc.display_name, doc.specialty);
      const slots = generateSlotsForDoctor(id);
      for (const slot of slots) {
        insertSlot.run(slot.id, slot.doctor_id, slot.start_time, slot.end_time);
      }
    }
  });

  seedAll();

  const doctorCount = db.prepare('SELECT COUNT(*) AS cnt FROM doctors').get().cnt;
  const slotCount   = db.prepare('SELECT COUNT(*) AS cnt FROM slots').get().cnt;
  console.log(`Seed complete: ${doctorCount} doctors, ${slotCount} slots inserted.`);

  closeDb();
}

run();
