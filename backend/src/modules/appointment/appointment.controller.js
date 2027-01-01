'use strict';

const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../../config/database');
const { sendNotification } = require('../notification/notification.service');

/** Two-hour cutoff in milliseconds */
const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

/**
 * Returns true if the appointment can still be modified
 * (start_time is at least 2 hours in the future).
 */
function withinCutoff(startTimeIso) {
  return new Date(startTimeIso) - Date.now() < TWO_HOURS_MS;
}

/**
 * Joins appointment row with slot and doctor details for API responses.
 */
function getEnrichedAppointment(db, appointmentId) {
  return db.prepare(`
    SELECT
      a.id, a.patient_id, a.doctor_id, a.slot_id, a.status, a.created_at, a.updated_at,
      d.display_name AS doctor_name, d.specialty,
      s.start_time, s.end_time
    FROM appointments a
    JOIN doctors d ON d.id = a.doctor_id
    JOIN slots   s ON s.id = a.slot_id
    WHERE a.id = ?
  `).get(appointmentId);
}

/**
 * POST /api/appointments
 * REQ03 – Books a slot atomically; the unique partial index on appointments prevents double-booking.
 */
async function book(req, res, next) {
  try {
    const { doctorId, slotId } = req.body;
    const patientId = req.patientId;
    const db = getDb();

    // 1. Verify the slot exists and belongs to the doctor
    const slot = db
      .prepare('SELECT * FROM slots WHERE id = ? AND doctor_id = ?')
      .get(slotId, doctorId);
    if (!slot) {
      return res.status(404).json({ code: 'SLOT_NOT_FOUND', message: 'Slot not found for this doctor.' });
    }

    // 2. Enforce 30-day booking window
    const now       = new Date();
    const windowEnd = new Date(now);
    windowEnd.setDate(windowEnd.getDate() + 30);
    if (new Date(slot.start_time) <= now || new Date(slot.start_time) >= windowEnd) {
      return res.status(400).json({
        code: 'OUTSIDE_BOOKING_WINDOW',
        message: 'Slots can only be booked within the next 30 days.',
      });
    }

    // 3. Attempt atomic insert – the partial unique index on (slot_id WHERE status='CONFIRMED')
    //    guarantees at most one confirmed appointment per slot across concurrent requests.
    const appointmentId = uuidv4();
    try {
      db.prepare(`
        INSERT INTO appointments (id, patient_id, doctor_id, slot_id, status)
        VALUES (?, ?, ?, ?, 'CONFIRMED')
      `).run(appointmentId, patientId, doctorId, slotId);
    } catch (dbErr) {
      if (dbErr.message && dbErr.message.includes('UNIQUE constraint failed')) {
        return res.status(409).json({
          code: 'SLOT_ALREADY_BOOKED',
          message: 'This slot has just been booked by another patient. Please choose a different slot.',
        });
      }
      throw dbErr;
    }

    const appointment = getEnrichedAppointment(db, appointmentId);

    // 4. Fire-and-forget confirmation notification (booking state is not affected by notification failures)
    const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(patientId);
    sendNotification({ appointment, patient, type: 'CONFIRMATION' }).catch((err) => {
      console.error('[Notification] Confirmation send failed (non-blocking):', err.message);
    });

    return res.status(201).json(appointment);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/appointments
 * REQ04 – Lists upcoming CONFIRMED appointments for the authenticated patient.
 */
function list(req, res, next) {
  try {
    const db = getDb();
    const appointments = db.prepare(`
      SELECT
        a.id, a.patient_id, a.doctor_id, a.slot_id, a.status, a.created_at, a.updated_at,
        d.display_name AS doctor_name, d.specialty,
        s.start_time, s.end_time
      FROM appointments a
      JOIN doctors d ON d.id = a.doctor_id
      JOIN slots   s ON s.id = a.slot_id
      WHERE a.patient_id = ?
        AND a.status = 'CONFIRMED'
        AND s.start_time > ?
      ORDER BY s.start_time ASC
    `).all(req.patientId, new Date().toISOString());

    return res.status(200).json({ appointments });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/appointments/:id/cancel
 * REQ04 – Cancels an appointment.
 * Blocked if the appointment is within 2 hours of its start time.
 */
function cancel(req, res, next) {
  try {
    const db = getDb();
    const appointment = db.prepare(`
      SELECT a.*, s.start_time
      FROM appointments a
      JOIN slots s ON s.id = a.slot_id
      WHERE a.id = ? AND a.patient_id = ?
    `).get(req.params.id, req.patientId);

    if (!appointment) {
      return res.status(404).json({ code: 'APPOINTMENT_NOT_FOUND', message: 'Appointment not found.' });
    }
    if (appointment.status !== 'CONFIRMED') {
      return res.status(409).json({
        code: 'INVALID_STATUS',
        message: `Appointment is already ${appointment.status.toLowerCase()}.`,
      });
    }
    if (withinCutoff(appointment.start_time)) {
      return res.status(409).json({
        code: 'CANCELLATION_NOT_ALLOWED',
        message: 'Appointments cannot be cancelled within 2 hours of the scheduled time.',
      });
    }

    db.prepare(`
      UPDATE appointments SET status = 'CANCELED', updated_at = ? WHERE id = ?
    `).run(new Date().toISOString(), appointment.id);

    return res.status(200).json({ appointmentId: appointment.id, status: 'CANCELED' });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/appointments/:id/reschedule
 * REQ04 – Reschedules an appointment atomically.
 * Old slot is released; new slot is booked in a single transaction.
 */
async function reschedule(req, res, next) {
  try {
    const { newSlotId } = req.body;
    const db = getDb();

    const appointment = db.prepare(`
      SELECT a.*, s.start_time
      FROM appointments a
      JOIN slots s ON s.id = a.slot_id
      WHERE a.id = ? AND a.patient_id = ?
    `).get(req.params.id, req.patientId);

    if (!appointment) {
      return res.status(404).json({ code: 'APPOINTMENT_NOT_FOUND', message: 'Appointment not found.' });
    }
    if (appointment.status !== 'CONFIRMED') {
      return res.status(409).json({
        code: 'INVALID_STATUS',
        message: `Appointment is already ${appointment.status.toLowerCase()}.`,
      });
    }
    if (withinCutoff(appointment.start_time)) {
      return res.status(409).json({
        code: 'RESCHEDULE_NOT_ALLOWED',
        message: 'Appointments cannot be rescheduled within 2 hours of the scheduled time.',
      });
    }

    // Validate new slot
    const newSlot = db.prepare('SELECT * FROM slots WHERE id = ?').get(newSlotId);
    if (!newSlot) {
      return res.status(404).json({ code: 'SLOT_NOT_FOUND', message: 'New slot not found.' });
    }

    // Enforce 30-day window for new slot
    const now       = new Date();
    const windowEnd = new Date(now);
    windowEnd.setDate(windowEnd.getDate() + 30);
    if (new Date(newSlot.start_time) <= now || new Date(newSlot.start_time) >= windowEnd) {
      return res.status(400).json({
        code: 'OUTSIDE_BOOKING_WINDOW',
        message: 'New slot must be within the next 30 days.',
      });
    }

    // Atomic: mark old appointment canceled + book new appointment in one transaction
    const newAppointmentId = uuidv4();
    try {
      db.transaction(() => {
        db.prepare(`
          UPDATE appointments SET status = 'CANCELED', updated_at = ? WHERE id = ?
        `).run(new Date().toISOString(), appointment.id);

        db.prepare(`
          INSERT INTO appointments (id, patient_id, doctor_id, slot_id, status)
          VALUES (?, ?, ?, ?, 'CONFIRMED')
        `).run(newAppointmentId, req.patientId, appointment.doctor_id, newSlotId);
      })();
    } catch (dbErr) {
      if (dbErr.message && dbErr.message.includes('UNIQUE constraint failed')) {
        return res.status(409).json({
          code: 'SLOT_ALREADY_BOOKED',
          message: 'The requested new slot is no longer available.',
        });
      }
      throw dbErr;
    }

    const updated = getEnrichedAppointment(db, newAppointmentId);

    // Send reschedule confirmation (fire-and-forget)
    const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(req.patientId);
    sendNotification({ appointment: updated, patient, type: 'CONFIRMATION' }).catch((err) => {
      console.error('[Notification] Reschedule confirmation send failed (non-blocking):', err.message);
    });

    return res.status(200).json(updated);
  } catch (err) {
    next(err);
  }
}

module.exports = { book, list, cancel, reschedule };
