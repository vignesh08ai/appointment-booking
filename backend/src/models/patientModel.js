'use strict';

const db = require('../config/database');

/**
 * PatientModel — all raw DB operations for the patients table.
 * Business logic lives in services, not here.
 */
const PatientModel = {
  /**
   * Find a patient by their UUID.
   * @param {string} id
   * @returns {object|undefined}
   */
  findById(id) {
    return db.prepare(`
      SELECT id, name, age, email, phone, created_at, updated_at
      FROM patients
      WHERE id = ?
    `).get(id);
  },

  /**
   * Find a patient by email (case-insensitive due to COLLATE NOCASE).
   * @param {string} email
   * @returns {object|undefined}
   */
  findByEmail(email) {
    return db.prepare(`
      SELECT id, name, age, email, phone, password_hash, created_at, updated_at
      FROM patients
      WHERE email = ?
    `).get(email);
  },

  /**
   * Find a patient by phone number.
   * @param {string} phone
   * @returns {object|undefined}
   */
  findByPhone(phone) {
    return db.prepare(`
      SELECT id, name, age, email, phone, created_at, updated_at
      FROM patients
      WHERE phone = ?
    `).get(phone);
  },

  /**
   * Create a new patient.
   * @param {object} data - { id, name, age, email, phone, password_hash }
   * @returns {object} Created patient (without password_hash)
   */
  create({ id, name, age, email, phone, password_hash }) {
    db.prepare(`
      INSERT INTO patients (id, name, age, email, phone, password_hash)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, name, age, email, phone, password_hash);

    return this.findById(id);
  },

  /**
   * Update editable fields. Only updates provided fields.
   * @param {string} id
   * @param {object} fields - Partial { name, age, email, phone }
   * @returns {object} Updated patient
   */
  update(id, fields) {
    const allowed = ['name', 'age', 'email', 'phone'];
    const updates = Object.keys(fields)
      .filter((k) => allowed.includes(k))
      .map((k) => `${k} = ?`);

    if (updates.length === 0) return this.findById(id);

    updates.push("updated_at = datetime('now')");

    const values = Object.keys(fields)
      .filter((k) => allowed.includes(k))
      .map((k) => fields[k]);

    values.push(id);

    db.prepare(`
      UPDATE patients
      SET ${updates.join(', ')}
      WHERE id = ?
    `).run(...values);

    return this.findById(id);
  },
};

module.exports = PatientModel;
