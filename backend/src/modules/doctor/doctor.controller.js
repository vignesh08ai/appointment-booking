'use strict';

const { getDb } = require('../../config/database');

/**
 * GET /api/specialties
 * Returns all distinct specialties for the doctor search filter UI.
 */
function listSpecialties(req, res, next) {
  try {
    const rows = getDb()
      .prepare('SELECT DISTINCT specialty FROM doctors ORDER BY specialty ASC')
      .all();
    return res.status(200).json({ specialties: rows.map((r) => r.specialty) });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/doctors?specialty=
 * Returns doctors, optionally filtered by specialty (case-insensitive).
 */
function listDoctors(req, res, next) {
  try {
    const { specialty } = req.query;
    const db = getDb();
    let doctors;
    if (specialty) {
      doctors = db
        .prepare(`SELECT id, display_name, specialty FROM doctors
                  WHERE specialty LIKE ? ORDER BY display_name ASC`)
        .all(`%${specialty}%`);
    } else {
      doctors = db
        .prepare('SELECT id, display_name, specialty FROM doctors ORDER BY specialty, display_name ASC')
        .all();
    }
    return res.status(200).json({ doctors });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/doctors/:doctorId/slots
 * Returns available (not yet booked) slots for a doctor within the next 30 days.
 * REQ02 – 30-day window enforced here.
 */
function listSlots(req, res, next) {
  try {
    const { doctorId } = req.params;
    const db = getDb();

    const doctor = db
      .prepare('SELECT id, display_name, specialty FROM doctors WHERE id = ?')
      .get(doctorId);
    if (!doctor) {
      return res.status(404).json({ code: 'DOCTOR_NOT_FOUND', message: 'Doctor not found.' });
    }

    const now         = new Date();
    const windowEnd   = new Date(now);
    windowEnd.setDate(windowEnd.getDate() + 30);

    /**
     * A slot is "available" if no CONFIRMED appointment references it.
     * We LEFT JOIN appointments and keep only rows where appointment.id IS NULL.
     */
    const slots = db.prepare(`
      SELECT s.id, s.start_time, s.end_time
      FROM slots s
      LEFT JOIN appointments a ON a.slot_id = s.id AND a.status = 'CONFIRMED'
      WHERE s.doctor_id = ?
        AND s.start_time > ?
        AND s.start_time < ?
        AND a.id IS NULL
      ORDER BY s.start_time ASC
    `).all(doctorId, now.toISOString(), windowEnd.toISOString());

    return res.status(200).json({ doctorId, doctor, slots });
  } catch (err) {
    next(err);
  }
}

module.exports = { listSpecialties, listDoctors, listSlots };
