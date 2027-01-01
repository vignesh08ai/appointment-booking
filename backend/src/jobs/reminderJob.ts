/**
 * REQ03.5 — 24-Hour Appointment Reminder Job
 *
 * Runs every hour (on the hour) and queries for CONFIRMED appointments
 * that are approximately 24 hours away and have not yet had a reminder sent.
 *
 * Strategy:
 *   - Window: appointments starting between (now + 23.5h) and (now + 24.5h)
 *   - This ±30-minute tolerance ensures hourly execution never misses an appointment.
 *   - `reminder_sent` flag prevents duplicate reminders.
 */

import cron from "node-cron";
import prisma from "../config/database";
import { notificationService } from "../services/notification.service";

async function sendReminders(): Promise<void> {
  const now = new Date();

  // 24h window with ±30 minute tolerance for hourly job
  const windowStart = new Date(now.getTime() + 23.5 * 60 * 60 * 1000);
  const windowEnd = new Date(now.getTime() + 24.5 * 60 * 60 * 1000);

  console.log(
    `[ReminderJob] Checking appointments between ${windowStart.toISOString()} and ${windowEnd.toISOString()}`
  );

  let appointments: Awaited<ReturnType<typeof prisma.appointment.findMany>>;

  try {
    appointments = await prisma.appointment.findMany({
      where: {
        status: "CONFIRMED",
        reminder_sent: false,
        appointment_time: {
          gte: windowStart,
          lte: windowEnd,
        },
      },
      include: {
        patient: true,
        doctor: true,
      },
    });
  } catch (err) {
    console.error("[ReminderJob] Failed to query appointments:", err);
    return;
  }

  if (appointments.length === 0) {
    console.log("[ReminderJob] No reminders to send.");
    return;
  }

  console.log(`[ReminderJob] Sending ${appointments.length} reminder(s)...`);

  for (const appointment of appointments) {
    try {
      await notificationService.sendAppointmentReminder(
        {
          name: appointment.patient.name,
          email: appointment.patient.email,
          phone: appointment.patient.phone,
          notificationPref: appointment.patient.notification_pref,
        },
        {
          id: appointment.id,
          appointmentTime: appointment.appointment_time,
          doctorName: appointment.doctor.name,
          doctorSpecialty: appointment.doctor.specialty,
        }
      );

      // Mark reminder as sent (idempotency)
      await prisma.appointment.update({
        where: { id: appointment.id },
        data: { reminder_sent: true },
      });

      console.log(
        `[ReminderJob] ✅ Reminder sent for appointment #${appointment.id} (patient: ${appointment.patient.email})`
      );
    } catch (err) {
      console.error(
        `[ReminderJob] ❌ Failed to send reminder for appointment #${appointment.id}:`,
        err
      );
      // Continue to next appointment even if one fails
    }
  }

  console.log("[ReminderJob] Done.");
}

/**
 * Start the reminder cron job.
 * Schedule: every hour at minute 0 ("0 * * * *").
 */
export function startReminderJob(): void {
  cron.schedule("0 * * * *", async () => {
    console.log("[ReminderJob] Running scheduled reminder check...");
    await sendReminders();
  });

  console.log("[ReminderJob] Reminder job scheduled (runs every hour).");

  // Also run immediately on startup to catch any missed reminders
  sendReminders().catch((err) => {
    console.error("[ReminderJob] Initial reminder check failed:", err);
  });
}

export { sendReminders };
