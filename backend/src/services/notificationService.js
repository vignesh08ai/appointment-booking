'use strict';

const nodemailer = require('nodemailer');
const config = require('../config');
const { v4: uuidv4 } = require('uuid');
const NotificationModel = require('../models/notificationModel');

// ─────────────────────────────────────────────
// Email transport (lazy-initialised)
// ─────────────────────────────────────────────
let _transporter = null;

const getTransporter = () => {
  if (!_transporter) {
    _transporter = nodemailer.createTransport({
      host: config.notification.email.host,
      port: config.notification.email.port,
      secure: config.notification.email.port === 465,
      auth: {
        user: config.notification.email.user,
        pass: config.notification.email.pass,
      },
    });
  }
  return _transporter;
};

// ─────────────────────────────────────────────
// SMS client (lazy-initialised)
// ─────────────────────────────────────────────
let _twilioClient = null;

const getTwilioClient = () => {
  if (!_twilioClient) {
    const twilio = require('twilio');
    _twilioClient = twilio(
      config.notification.sms.accountSid,
      config.notification.sms.authToken
    );
  }
  return _twilioClient;
};

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────
const formatDate = (isoString) => {
  const d = new Date(isoString);
  return d.toLocaleString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: config.clinicTimezone,
  });
};

const sendEmail = async ({ to, subject, text }) => {
  const transporter = getTransporter();
  await transporter.sendMail({
    from: config.notification.email.from,
    to,
    subject,
    text,
  });
};

const sendSms = async ({ to, body }) => {
  const client = getTwilioClient();
  await client.messages.create({
    from: config.notification.sms.fromNumber,
    to,
    body,
  });
};

// ─────────────────────────────────────────────
// Determine which channel to use
// ─────────────────────────────────────────────
const resolveChannel = (patient) => {
  const ch = config.notification.channel;
  if (ch === 'sms') return 'sms';
  if (ch === 'email') return 'email';
  // 'auto': prefer email, fall back to SMS
  return patient.email ? 'email' : 'sms';
};

// ─────────────────────────────────────────────
// Core: send notification and record result
// ─────────────────────────────────────────────
const send = async ({ appointmentId, type, patient, doctorName, scheduledTime }) => {
  const channel = resolveChannel(patient);
  const destination = channel === 'email' ? patient.email : patient.phone;
  const dateStr = formatDate(scheduledTime);

  let subject, body;

  if (type === 'confirmation') {
    subject = 'Appointment Confirmed';
    body = `Hi ${patient.name},\n\nYour appointment with ${doctorName} has been confirmed for ${dateStr}.\n\nIf you need to reschedule or cancel, please do so at least 2 hours before your appointment.\n\nThank you!`;
  } else {
    subject = 'Appointment Reminder — Tomorrow';
    body = `Hi ${patient.name},\n\nThis is a reminder that you have an appointment with ${doctorName} tomorrow at ${dateStr}.\n\nPlease arrive 10 minutes early.\n\nThank you!`;
  }

  const notifId = uuidv4();
  NotificationModel.create({
    id: notifId,
    appointment_id: appointmentId,
    type,
    channel,
    destination,
  });

  try {
    if (channel === 'email') {
      await sendEmail({ to: destination, subject, text: body });
    } else {
      await sendSms({ to: destination, body });
    }
    NotificationModel.markSent(notifId);
    console.log(`[Notification] ${type} sent via ${channel} to ${destination}`);
  } catch (err) {
    NotificationModel.markFailed(notifId);
    console.error(`[Notification] Failed to send ${type} via ${channel}:`, err.message);
    // Non-fatal — booking should not fail because notification failed
  }
};

// ─────────────────────────────────────────────
// Public API
// ─────────────────────────────────────────────

/**
 * Send a booking confirmation notification.
 */
const sendConfirmation = async ({ appointmentId, patient, doctorName, scheduledTime }) => {
  await send({ appointmentId, type: 'confirmation', patient, doctorName, scheduledTime });
};

/**
 * Send a 24-hour reminder notification.
 */
const sendReminder = async ({ appointmentId, patient, doctorName, scheduledTime }) => {
  await send({ appointmentId, type: 'reminder', patient, doctorName, scheduledTime });
};

module.exports = { sendConfirmation, sendReminder };
