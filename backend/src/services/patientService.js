'use strict';

const { Patient } = require('../models');
const { createError } = require('../middleware/errorHandler');

/**
 * Returns the patient's profile.
 * @param {string} patientId
 * @returns {Patient}
 */
async function getProfile(patientId) {
  const patient = await Patient.findByPk(patientId);
  if (!patient) throw createError('Patient not found.', 404);
  return patient;
}

/**
 * Updates mutable profile fields (name, age, phone, email).
 * Enforces uniqueness of email and phone.
 *
 * @param {string} patientId
 * @param {{ name?, age?, phone?, email? }} updates
 * @returns {Patient}
 */
async function updateProfile(patientId, updates) {
  const patient = await Patient.findByPk(patientId);
  if (!patient) throw createError('Patient not found.', 404);

  const { name, age, phone, email } = updates;

  // Validate uniqueness of email if changing it
  if (email && email.toLowerCase() !== patient.email) {
    const existing = await Patient.findOne({ where: { email: email.toLowerCase() } });
    if (existing) throw createError('This email address is already in use by another account.', 409);
    patient.email = email.toLowerCase().trim();
  }

  // Validate uniqueness of phone if changing it
  if (phone && phone !== patient.phone) {
    const existing = await Patient.findOne({ where: { phone } });
    if (existing) throw createError('This phone number is already in use by another account.', 409);
    patient.phone = phone.trim();
  }

  if (name !== undefined) patient.name = name.trim();
  if (age !== undefined) patient.age = parseInt(age, 10);

  await patient.save();
  return patient;
}

module.exports = { getProfile, updateProfile };
