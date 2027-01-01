'use strict';

const db = require('../config/database');

const DoctorModel = {
  /**
   * Find all doctors, optionally filtered by specialty.
   * @param {string|null} specialty
   * @returns {object[]}
   */
  findAll(specialty = null) {
    if (specialty) {
      return db.prepare(`
        SELECT id, name, specialty FROM doctors
        WHERE LOWER(specialty) = LOWER(?)
        ORDER BY name ASC
      `).all(specialty);
    }
    return db.prepare(`
      SELECT id, name, specialty FROM doctors
      ORDER BY specialty ASC, name ASC
    `).all();
  },

  /**
   * Get all distinct specialties.
   * @returns {string[]}
   */
  findSpecialties() {
    return db.prepare(`
      SELECT DISTINCT specialty FROM doctors ORDER BY specialty ASC
    `).all().map((r) => r.specialty);
  },

  /**
   * Find a doctor by ID.
   * @param {string} id
   * @returns {object|undefined}
   */
  findById(id) {
    return db.prepare(`
      SELECT id, name, specialty FROM doctors WHERE id = ?
    `).get(id);
  },
};

module.exports = DoctorModel;
