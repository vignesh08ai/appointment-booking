'use strict';

const cron = require('node-cron');
const { getDb } = require('../config/database');
const { sendNotification } = require('../modules/notification/notification.service');

/**
 * Reminder worker – runs every 5 minutes.
 * Finds all CONFIRMED appointments whose start_time falls within the
 * 24-hour reminder window and for which a REMINDER notification has not
 * yet been sent (SENT status in notification_log).
 *
 * REQ05: Automated reminders sent 24 hours prior; not sent for CANCELED appointments.
 */
function startReminderJob() {
  // Run every 5 minutes
  cron.schedule('*/5 * * * *', async () => {
    try {
      const db = getDb();
      const now         = new Date();
      const windowStart = new Date(now.getTime() + 23 * 60 * 60 * 1000);
      const windowEnd   = new Date(now.getTime() + 25 * 60 * 60 * 1000);

      /**
       * Select CONFIRMED appointments within the 24h window that do NOT yet have
       * a SENT REMINDER notification (idempotency guard).
       */
      const appointments = db.prepare(`
        SELECT
          a.id, a.patient_id, a.doctor_id, a.slot_id, a.status,
          d.display_name AS doctor_name, d.specialty,
          s.start_time, s.end_time
        FROM appointments a
        JOIN doctors  d ON d.id = a.doctor_id
        JOIN slots    s ON s.id = a.slot_id
        WHERE a.status = 'CONFIRMED'
          AND s.start_time >= ?
          AND s.start_time <  ?
          AND NOT EXISTS (
            SELECT 1 FROM notification_log nl
            WHERE nl.appointment_id = a.id
              AND nl.type    = 'REMINDER'
              AND nl.status  = 'SENT'
          )
      `).all(windowStart.toISOString(), windowEnd.toISOString());

      if (appointments.length === 0) return;

      console.log(`[ReminderJob] Processing ${appointments.length} reminder(s)...`);

      for (const appt of appointments) {
        const patient = db
          .prepare('SELECT * FROM patients WHERE id = ?')
          .get(appt.patient_id);
        if (!patient) continue;

        try {
          await sendNotification({ appointment: appt, patient, type: 'REMINDER' });
          console.log(`[ReminderJob] Sent reminder for appointment ${appt.id}`);
        } catch (err) {
          console.error(`[ReminderJob] Failed reminder for appointment ${appt.id}:`, err.message);
        }
      }
    } catch (err) {
      console.error('[ReminderJob] Unexpected error:', err.message);
    }
  });

  console.log('[ReminderJob] Reminder scheduler started (runs every 5 minutes).');
}

module.exports = { startReminderJob };
