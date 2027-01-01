'use strict';

const bcrypt   = require('bcryptjs');
const jwt      = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../../config/database');

/**
 * POST /api/auth/login
 * Validates email + password, returns a signed JWT on success.
 * Returns a generic error for any credential mismatch (no hint about which field is wrong).
 */
async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const db = getDb();

    const patient = db
      .prepare('SELECT id, name, email, password_hash FROM patients WHERE email = ?')
      .get(email);

    // Constant-time comparison even on miss (mitigates timing attacks)
    const hash = patient ? patient.password_hash : '$2a$12$invalidhashpadding000000000000000000000000000000000000000';
    const match = await bcrypt.compare(password, hash);

    if (!patient || !match) {
      return res.status(401).json({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password.',
      });
    }

    const jti = uuidv4();
    const token = jwt.sign(
      { sub: patient.id, name: patient.name, jti },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    return res.status(200).json({
      token,
      patientId: patient.id,
      name: patient.name,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/auth/logout
 * Revokes the current JWT by persisting its jti in revoked_tokens.
 */
function logout(req, res, next) {
  try {
    getDb()
      .prepare('INSERT OR IGNORE INTO revoked_tokens (jti) VALUES (?)')
      .run(req.tokenJti);

    return res.status(204).send();
  } catch (err) {
    next(err);
  }
}

module.exports = { login, logout };
