'use strict';

const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../../config/database');

const BCRYPT_ROUNDS = 12;

/** Strip sensitive fields before returning patient data. */
function sanitize(patient) {
  const { password_hash, ...safe } = patient;
  return safe;
}

/**
 * POST /api/patients/register
 * Creates a new patient account.
 * REQ01 – enforces unique email and phone via DB constraints.
 */
async function register(req, res, next) {
  try {
    const {
      name,
      age,
      email,
      phone,
      password,
      preferredNotificationChannel = 'EMAIL',
    } = req.body;

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const id = uuidv4();
    const db = getDb();

    try {
      db.prepare(`
        INSERT INTO patients (id, name, age, email, phone, password_hash, preferred_notification_channel)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(id, name, age, email, phone, passwordHash, preferredNotificationChannel);
    } catch (dbErr) {
      if (dbErr.message && dbErr.message.includes('UNIQUE constraint failed')) {
        const field = dbErr.message.includes('email') ? 'email' : 'phone';
        const code  = field === 'email' ? 'EMAIL_ALREADY_IN_USE' : 'PHONE_ALREADY_IN_USE';
        return res.status(409).json({
          code,
          message: `This ${field} is already associated with an account.`,
        });
      }
      throw dbErr;
    }

    const created = db.prepare('SELECT * FROM patients WHERE id = ?').get(id);
    return res.status(201).json(sanitize(created));
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/patients/me
 * Returns the authenticated patient's profile (no password hash).
 */
function getProfile(req, res, next) {
  try {
    const patient = getDb()
      .prepare('SELECT * FROM patients WHERE id = ?')
      .get(req.patientId);

    if (!patient) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Patient not found.' });
    }
    return res.status(200).json(sanitize(patient));
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/patients/me
 * Allows patients to update their name, age, email, phone, or preferred channel.
 * Enforces uniqueness on email/phone.
 */
function updateProfile(req, res, next) {
  try {
    const db = getDb();
    const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(req.patientId);
    if (!patient) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Patient not found.' });
    }

    const allowedFields = ['name', 'age', 'email', 'phone', 'preferred_notification_channel'];
    const updates = {};

    if (req.body.name    !== undefined) updates.name    = req.body.name;
    if (req.body.age     !== undefined) updates.age     = req.body.age;
    if (req.body.email   !== undefined) updates.email   = req.body.email;
    if (req.body.phone   !== undefined) updates.phone   = req.body.phone;
    if (req.body.preferredNotificationChannel !== undefined) {
      updates.preferred_notification_channel = req.body.preferredNotificationChannel;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ code: 'NO_CHANGES', message: 'No updatable fields provided.' });
    }

    const setClauses = Object.keys(updates)
      .map((k) => `${k} = ?`)
      .join(', ');
    const values = [...Object.values(updates), new Date().toISOString(), req.patientId];

    try {
      db.prepare(`
        UPDATE patients SET ${setClauses}, updated_at = ? WHERE id = ?
      `).run(...values);
    } catch (dbErr) {
      if (dbErr.message && dbErr.message.includes('UNIQUE constraint failed')) {
        const field = dbErr.message.includes('email') ? 'email' : 'phone';
        const code  = field === 'email' ? 'EMAIL_ALREADY_IN_USE' : 'PHONE_ALREADY_IN_USE';
        return res.status(409).json({
          code,
          message: `This ${field} is already associated with another account.`,
        });
      }
      throw dbErr;
    }

    const updated = db.prepare('SELECT * FROM patients WHERE id = ?').get(req.patientId);
    return res.status(200).json(sanitize(updated));
  } catch (err) {
    next(err);
  }
}

module.exports = { register, getProfile, updateProfile };
