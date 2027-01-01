'use strict';

const db = require('../config/database');

const SlotModel = {
  /**
   * Get available slots for a doctor within the next 30 days.
   * @param {string} doctorId
   * @returns {object[]}
   */
  findAvailableByDoctor(doctorId) {
    const now = new Date().toISOString();
    const maxDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    return db.prepare(`
      SELECT id, doctor_id, start_time, status
      FROM slots
      WHERE doctor_id = ?
        AND status = 'available'
        AND start_time > ?
        AND start_time <= ?
      ORDER BY start_time ASC
    `).all(doctorId, now, maxDate);
  },

  /**
   * Find a slot by ID.
   * @param {string} id
   * @returns {object|undefined}
   */
  findById(id) {
    return db.prepare(`
      SELECT id, doctor_id, start_time, status FROM slots WHERE id = ?
    `).get(id);
  },

  /**
   * Atomically mark a slot as booked ONLY if it is currently available.
   * Returns the number of rows updated (1 = success, 0 = already booked/not found).
   * @param {string} id
   * @returns {number} changes
   */
  bookIfAvailable(id) {
    const result = db.prepare(`
      UPDATE slots
      SET status = 'booked', updated_at = datetime('now')
      WHERE id = ? AND status = 'available'
    `).run(id);
    return result.changes;
  },

  /**
   * Release a slot back to available.
   * @param {string} id
   */
  release(id) {
    db.prepare(`
      UPDATE slots
      SET status = 'available', updated_at = datetime('now')
      WHERE id = ?
    `).run(id);
  },
};

module.exports = SlotModel;
