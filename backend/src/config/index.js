'use strict';

require('dotenv').config();

const config = {
  port: parseInt(process.env.PORT, 10) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',

  jwt: {
    secret: process.env.JWT_SECRET || 'dev_secret_change_in_production',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },

  db: {
    path: process.env.DB_PATH || './data/app.db',
  },

  clinicTimezone: process.env.CLINIC_TIMEZONE || 'America/New_York',

  notification: {
    channel: process.env.NOTIFICATION_CHANNEL || 'email', // 'email' | 'sms' | 'auto'
    email: {
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT, 10) || 587,
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
      from: process.env.EMAIL_FROM || 'noreply@appointmentbooking.com',
    },
    sms: {
      accountSid: process.env.TWILIO_ACCOUNT_SID,
      authToken: process.env.TWILIO_AUTH_TOKEN,
      fromNumber: process.env.TWILIO_FROM_NUMBER,
    },
  },

  reminderCron: process.env.REMINDER_CRON || '*/5 * * * *',

  // Business rules (immutable constants)
  rules: {
    slotWindowDays: 30,          // Only allow booking within next 30 days
    cancelCutoffHours: 2,        // Cancel/reschedule allowed up to 2h before
    reminderHoursBefore: 24,     // Send reminder 24h before appointment
    // Reminder window tolerance: if appointment is within 30 days but
    // booked less than 24h before, send reminder immediately on booking
    lateBookingReminderHours: 2,
  },
};

module.exports = config;
