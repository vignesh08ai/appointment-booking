'use strict';

const nodemailer = require('nodemailer');
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../../config/database');

/**
 * Lazily initialised transporter.
 * When NOTIFICATION_MOCK=true (or no SMTP config), messages are only logged to console.
 */
let _transporter = null;

function getTransporter() {
  if (_transporter) return _transporter;

  const isMock =
    process.env.NOTIFICATION_MOCK === 'true' ||
    !process.env.SMTP_HOST;

  if (isMock) {
    _transporter = nodemailer.createTransport({ jsonTransport: true });
  } else {
    _transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      secure: process.env.SMTP_PORT === '465',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return _transporter;
}

/** Format an ISO date string for human-readable display */
function formatDate(iso) {
  return new Date(iso).toLocaleString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long',
    day: 'numeric', hour: '2-digit', minute: '2-digit',
    timeZone: process.env.CLINIC_TIMEZONE || 'UTC',
  });
}

/** Build the email subject and HTML body for CONFIRMATION and REMINDER types. */
function buildEmail({ appointment, patient, type }) {
  const apptTime = formatDate(appointment.start_time);
  const doctorName = appointment.doctor_name || 'your doctor';
  const specialty  = appointment.specialty   || '';

  if (type === 'CONFIRMATION') {
    return {
      subject: 'Your Appointment is Confirmed',
      html: `
        <h2>Appointment Confirmed</h2>
        <p>Hi ${patient.name},</p>
        <p>Your appointment has been successfully booked:</p>
        <ul>
          <li><strong>Doctor:</strong> ${doctorName} (${specialty})</li>
          <li><strong>Date &amp; Time:</strong> ${apptTime}</li>
          <li><strong>Appointment ID:</strong> ${appointment.id}</li>
        </ul>
        <p>To cancel or reschedule, please do so at least 2 hours before your appointment.</p>
        <p>Thank you for choosing our clinic.</p>
      `,
    };
  }

  // REMINDER
  return {
    subject: 'Appointment Reminder – Tomorrow',
    html: `
      <h2>Appointment Reminder</h2>
      <p>Hi ${patient.name},</p>
      <p>This is a reminder that you have an appointment tomorrow:</p>
      <ul>
        <li><strong>Doctor:</strong> ${doctorName} (${specialty})</li>
        <li><strong>Date &amp; Time:</strong> ${apptTime}</li>
        <li><strong>Appointment ID:</strong> ${appointment.id}</li>
      </ul>
      <p>If you need to cancel or reschedule, please do so at least 2 hours before your appointment.</p>
    `,
  };
}

/**
 * Sends a notification (CONFIRMATION or REMINDER) for an appointment.
 * - Records attempt and outcome in notification_log.
 * - Booking/appointment state is never changed on notification failure.
 *
 * @param {{ appointment: object, patient: object, type: 'CONFIRMATION'|'REMINDER' }} options
 */
async function sendNotification({ appointment, patient, type }) {
  const db = getDb();
  const channel   = patient.preferred_notification_channel || 'EMAIL';
  const recipient = channel === 'EMAIL' ? patient.email : patient.phone;
  const logId     = uuidv4();

  // Insert PENDING log entry
  db.prepare(`
    INSERT INTO notification_log (id, appointment_id, type, channel, recipient, status)
    VALUES (?, ?, ?, ?, ?, 'PENDING')
  `).run(logId, appointment.id, type, channel, recipient);

  const isMock =
    process.env.NOTIFICATION_MOCK === 'true' ||
    !process.env.SMTP_HOST;

  try {
    if (channel === 'EMAIL') {
      const { subject, html } = buildEmail({ appointment, patient, type });
      const from = process.env.SMTP_FROM || 'noreply@clinic.com';

      if (isMock) {
        // In mock mode, print notification to console (no real email sent)
        console.log(`[Notification:MOCK] type=${type} to=${recipient}`);
        console.log(`  Subject: ${subject}`);
      } else {
        await getTransporter().sendMail({ from, to: recipient, subject, html });
      }
    } else {
      // SMS channel: log only (real SMS provider integration can be added here)
      console.log(`[Notification:SMS] type=${type} to=${recipient}`);
    }

    // Update log to SENT
    db.prepare(`
      UPDATE notification_log
      SET status = 'SENT', sent_at = ?, error_message = NULL
      WHERE id = ?
    `).run(new Date().toISOString(), logId);
  } catch (err) {
    console.error('[Notification] Failed to send:', err.message);
    db.prepare(`
      UPDATE notification_log SET status = 'FAILED', error_message = ? WHERE id = ?
    `).run(err.message, logId);
    // Re-throw so caller can handle (e.g., schedule retry)
    throw err;
  }
}

module.exports = { sendNotification };
