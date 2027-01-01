'use strict';

const cron = require('node-cron');
const config = require('../config');
const AppointmentModel = require('../models/appointmentModel');
const notifService = require('../services/notificationService');

/**
 * reminderJob — scans for appointments due for a 24-hour reminder and sends them.
 *
 * Idempotency: AppointmentModel.findDueForReminder() excludes appointments
 * that already have a sent reminder notification, so double-sends are prevented
 * even if the cron fires multiple times within the tolerance window.
 *
 * Window tolerance is set to (REMINDER_CRON frequency + 1 minute) to avoid
 * missing appointments at window boundaries.
 */
const runReminderJob = async () => {
  console.log('[ReminderJob] Running reminder check…');

  // 10-minute tolerance window (safe for a */5 cron schedule)
  const appointments = AppointmentModel.findDueForReminder(10);

  if (appointments.length === 0) {
    console.log('[ReminderJob] No reminders due.');
    return;
  }

  console.log(`[ReminderJob] Found ${appointments.length} appointment(s) to remind.`);

  for (const appt of appointments) {
    try {
      await notifService.sendReminder({
        appointmentId: appt.id,
        patient: {
          id: appt.patient_id,
          name: appt.patient_name,
          email: appt.patient_email,
          phone: appt.patient_phone,
        },
        doctorName: appt.doctor_name,
        scheduledTime: appt.scheduled_time,
      });
    } catch (err) {
      // Log but don't abort the loop — process remaining appointments
      console.error(`[ReminderJob] Failed for appointment ${appt.id}:`, err.message);
    }
  }

  console.log('[ReminderJob] Done.');
};

/**
 * Start the reminder cron job.
 * Called once from server.js on startup.
 */
const startReminderJob = () => {
  const schedule = config.reminderCron;

  if (!cron.validate(schedule)) {
    console.error(`[ReminderJob] Invalid cron schedule: "${schedule}". Job not started.`);
    return;
  }

  console.log(`[ReminderJob] Scheduler started (cron: ${schedule})`);
  cron.schedule(schedule, runReminderJob);
};

module.exports = { startReminderJob, runReminderJob };
