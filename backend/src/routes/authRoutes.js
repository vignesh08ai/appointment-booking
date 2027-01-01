'use strict';

const express  = require('express');
const { body } = require('express-validator');
const bcrypt   = require('bcryptjs');
const jwt      = require('jsonwebtoken');

const config        = require('../config');
const PatientModel  = require('../models/patientModel');
const { validate }  = require('../middleware/errorHandler');

const router = express.Router();

// ─────────────────────────────────────────────
// POST /api/v1/auth/login
// ─────────────────────────────────────────────
router.post(
  '/login',
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required.'),
    body('password').notEmpty().withMessage('Password is required.'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { email, password } = req.body;

      const patient = PatientModel.findByEmail(email);
      if (!patient) {
        // Generic message to prevent email enumeration
        return res.status(401).json({
          error: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password.',
        });
      }

      const isMatch = await bcrypt.compare(password, patient.password_hash);
      if (!isMatch) {
        return res.status(401).json({
          error: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password.',
        });
      }

      const token = jwt.sign(
        { sub: patient.id, email: patient.email },
        config.jwt.secret,
        { expiresIn: config.jwt.expiresIn }
      );

      return res.status(200).json({
        token,
        patient: {
          id:    patient.id,
          name:  patient.name,
          age:   patient.age,
          email: patient.email,
          phone: patient.phone,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// ─────────────────────────────────────────────
// POST /api/v1/auth/logout
// JWT is stateless; the client drops the token.
// This endpoint exists for UX consistency.
// ─────────────────────────────────────────────
router.post('/logout', (req, res) => {
  res.status(200).json({ message: 'Logged out successfully.' });
});

module.exports = router;
