'use strict';

const db = require('../config/database');

const AppointmentModel = {
  /**
   * Create a new appointment record.
   * @param {object} data - { id, patient_id, doctor_id, slot_id, scheduled_time }
   * @returns {object}
   */
  create({ id, patient_id, doctor_id, slot_id, scheduled_time }) {
    db.prepare(`
      INSERT INTO appointments (id, patient_id, doctor_id, slot_id, scheduled_time)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, patient_id, doctor_id, slot_id, scheduled_time);

    return this.findById(id);
  },

  /**
   * Find an appointment by ID (with doctor name joined).
   * @param {string} id
   * @returns {object|undefined}
   */
  findById(id) {
    return db.prepare(`
      SELECT
        a.id, a.patient_id, a.doctor_id, a.slot_id,
        a.scheduled_time, a.status, a.created_at, a.updated_at,
        d.name AS doctor_name, d.specialty AS doctor_specialty
      FROM appointments a
      JOIN doctors d ON d.id = a.doctor_id
      WHERE a.id = ?
    `).get(id);
  },

  /**
   * Get all appointments for a patient, ordered by scheduled time.
   * @param {string} patientId
   * @param {string|null} status - optional filter
   * @returns {object[]}
   */
  findByPatient(patientId, status = null) {
    if (status) {
      return db.prepare(`
        SELECT
          a.id, a.patient_id, a.doctor_id, a.slot_id,
          a.scheduled_time, a.status, a.created_at, a.updated_at,
          d.name AS doctor_name, d.specialty AS doctor_specialty
        FROM appointments a
        JOIN doctors d ON d.id = a.doctor_id
        WHERE a.patient_id = ? AND a.status = ?
        ORDER BY a.scheduled_time ASC
      `).all(patientId, status);
    }

    return db.prepare(`
      SELECT
        a.id, a.patient_id, a.doctor_id, a.slot_id,
        a.scheduled_time, a.status, a.created_at, a.updated_at,
        d.name AS doctor_name, d.specialty AS doctor_specialty
      FROM appointments a
      JOIN doctors d ON d.id = a.doctor_id
      WHERE a.patient_id = ?
      ORDER BY a.scheduled_time ASC
    `).all(patientId);
  },

  /**
   * Update appointment status.
   * @param {string} id
   * @param {string} status - 'booked' | 'cancelled' | 'rescheduled'
   */
  updateStatus(id, status) {
    db.prepare(`
      UPDATE appointments
      SET status = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(status, id);
  },

  /**
   * Update the slot reference and scheduled time (used during reschedule).
   * @param {string} id
   * @param {string} newSlotId
   * @param {string} newScheduledTime
   */
  updateSlot(id, newSlotId, newScheduledTime) {
    db.prepare(`
      UPDATE appointments
      SET slot_id = ?, scheduled_time = ?, status = 'rescheduled',
          updated_at = datetime('now')
      WHERE id = ?
    `).run(newSlotId, newScheduledTime, id);
  },

  /**
   * Find appointments that need a reminder sent.
   * Conditions:
   *   - status is 'booked' or 'rescheduled'
   *   - scheduled_time is between (now + 24h - tolerance) and (now + 24h + tolerance)
   *   - no 'reminder' notification with status 'sent' exists yet
   * @param {number} windowMinutes - Tolerance window (should match cron frequency)
   * @returns {object[]}
   */
  findDueForReminder(windowMinutes = 10) {
    const windowMs = windowMinutes * 60 * 1000;
    const reminderWindowStart = new Date(Date.now() + 24 * 60 * 60 * 1000 - windowMs).toISOString();
    const reminderWindowEnd   = new Date(Date.now() + 24 * 60 * 60 * 1000 + windowMs).toISOString();

    return db.prepare(`
      SELECT
        a.id, a.patient_id, a.doctor_id, a.slot_id,
        a.scheduled_time, a.status,
        p.name AS patient_name, p.email AS patient_email, p.phone AS patient_phone,
        d.name AS doctor_name
      FROM appointments a
      JOIN patients p  ON p.id = a.patient_id
      JOIN doctors  d  ON d.id = a.doctor_id
      WHERE a.status IN ('booked', 'rescheduled')
        AND a.scheduled_time >= ?
        AND a.scheduled_time <= ?
        AND NOT EXISTS (
          SELECT 1 FROM notifications n
          WHERE n.appointment_id = a.id
            AND n.type = 'reminder'
            AND n.status = 'sent'
        )
    `).all(reminderWindowStart, reminderWindowEnd);
  },
};

module.exports = AppointmentModel;
