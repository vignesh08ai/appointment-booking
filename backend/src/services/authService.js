'use strict';

const bcrypt = require('bcryptjs');
const { Patient } = require('../models');
const { signToken } = require('../utils/jwt');
const { createError } = require('../middleware/errorHandler');

const SALT_ROUNDS = 12;

/**
 * Registers a new patient.
 * @param {{ name, age, email, phone, password }} data
 * @returns {{ patient, token }}
 */
async function register({ name, age, email, phone, password }) {
  // Check for duplicate email
  const existingEmail = await Patient.findOne({ where: { email: email.toLowerCase() } });
  if (existingEmail) {
    throw createError('An account with this email address already exists.', 409);
  }

  // Check for duplicate phone
  const existingPhone = await Patient.findOne({ where: { phone } });
  if (existingPhone) {
    throw createError('An account with this phone number already exists.', 409);
  }

  const password_hash = await bcrypt.hash(password, SALT_ROUNDS);

  const patient = await Patient.create({
    name: name.trim(),
    age: parseInt(age, 10),
    email: email.toLowerCase().trim(),
    phone: phone.trim(),
    password_hash,
  });

  const token = signToken({ id: patient.id, email: patient.email });

  return { patient, token };
}

/**
 * Authenticates a patient with email and password.
 * @param {{ email, password }} credentials
 * @returns {{ patient, token }}
 */
async function login({ email, password }) {
  // Include password_hash in the query
  const patient = await Patient.scope('withPassword').findOne({
    where: { email: email.toLowerCase() },
  });

  if (!patient) {
    throw createError('Invalid email or password.', 401);
  }

  const isMatch = await bcrypt.compare(password, patient.password_hash);
  if (!isMatch) {
    throw createError('Invalid email or password.', 401);
  }

  const token = signToken({ id: patient.id, email: patient.email });

  // Return patient without password
  const safePatient = await Patient.findByPk(patient.id);
  return { patient: safePatient, token };
}

module.exports = { register, login };
