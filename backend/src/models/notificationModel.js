'use strict';

const db = require('../config/database');

const NotificationModel = {
  /**
   * Create a notification record.
   * @param {object} data - { id, appointment_id, type, channel, destination }
   */
  create({ id, appointment_id, type, channel, destination }) {
    db.prepare(`
      INSERT INTO notifications (id, appointment_id, type, channel, destination)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, appointment_id, type, channel, destination);
  },

  /**
   * Mark a notification as sent.
   * @param {string} id
   */
  markSent(id) {
    db.prepare(`
      UPDATE notifications
      SET status = 'sent', sent_at = datetime('now')
      WHERE id = ?
    `).run(id);
  },

  /**
   * Mark a notification as failed.
   * @param {string} id
   */
  markFailed(id) {
    db.prepare(`
      UPDATE notifications
      SET status = 'failed'
      WHERE id = ?
    `).run(id);
  },

  /**
   * Check whether a sent notification of a given type already exists for an appointment.
   * Used to prevent duplicate reminders.
   * @param {string} appointmentId
   * @param {string} type - 'confirmation' | 'reminder'
   * @returns {boolean}
   */
  alreadySent(appointmentId, type) {
    const row = db.prepare(`
      SELECT 1 FROM notifications
      WHERE appointment_id = ? AND type = ? AND status = 'sent'
      LIMIT 1
    `).get(appointmentId, type);
    return !!row;
  },
};

module.exports = NotificationModel;
