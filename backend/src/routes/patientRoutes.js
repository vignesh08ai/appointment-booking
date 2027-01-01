'use strict';

const express  = require('express');
const { body } = require('express-validator');
const bcrypt   = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

const PatientModel       = require('../models/patientModel');
const { authenticate }   = require('../middleware/auth');
const { validate }       = require('../middleware/errorHandler');

const router = express.Router();

// ─────────────────────────────────────────────
// POST /api/v1/patients/register
// ─────────────────────────────────────────────
router.post(
  '/register',
  [
    body('name')
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage('Name must be between 2 and 100 characters.'),
    body('age')
      .isInt({ min: 1, max: 149 })
      .withMessage('Age must be a valid number between 1 and 149.'),
    body('email')
      .isEmail()
      .normalizeEmail()
      .withMessage('A valid email address is required.'),
    body('phone')
      .matches(/^\+?[1-9]\d{7,14}$/)
      .withMessage('A valid phone number is required (E.164 format, e.g. +15551234567).'),
    body('password')
      .isLength({ min: 8 })
      .withMessage('Password must be at least 8 characters.'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { name, age, email, phone, password } = req.body;

      // Check uniqueness before insert to provide clear error messages
      if (PatientModel.findByEmail(email)) {
        return res.status(409).json({
          error: 'DUPLICATE_CONTACT',
          message: 'This email address is already in use.',
        });
      }

      if (PatientModel.findByPhone(phone)) {
        return res.status(409).json({
          error: 'DUPLICATE_CONTACT',
          message: 'This phone number is already in use.',
        });
      }

      const password_hash = await bcrypt.hash(password, 12);
      const id = uuidv4();

      const patient = PatientModel.create({ id, name, age: parseInt(age, 10), email, phone, password_hash });

      return res.status(201).json({
        message: 'Registration successful.',
        patient,
      });
    } catch (err) {
      next(err);
    }
  }
);

// ─────────────────────────────────────────────
// GET /api/v1/patients/me
// ─────────────────────────────────────────────
router.get('/me', authenticate, (req, res) => {
  // Patient already loaded by authenticate middleware
  res.status(200).json({ patient: req.patient });
});

// ─────────────────────────────────────────────
// PUT /api/v1/patients/me
// ─────────────────────────────────────────────
router.put(
  '/me',
  authenticate,
  [
    body('name')
      .optional()
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage('Name must be between 2 and 100 characters.'),
    body('age')
      .optional()
      .isInt({ min: 1, max: 149 })
      .withMessage('Age must be a valid number between 1 and 149.'),
    body('email')
      .optional()
      .isEmail()
      .normalizeEmail()
      .withMessage('A valid email address is required.'),
    body('phone')
      .optional()
      .matches(/^\+?[1-9]\d{7,14}$/)
      .withMessage('A valid phone number is required.'),
  ],
  validate,
  (req, res, next) => {
    try {
      const { name, age, email, phone } = req.body;
      const patientId = req.patient.id;

      // Check uniqueness for changed contact fields
      if (email && email !== req.patient.email) {
        const existing = PatientModel.findByEmail(email);
        if (existing && existing.id !== patientId) {
          return res.status(409).json({
            error: 'DUPLICATE_CONTACT',
            message: 'This email address is already in use.',
          });
        }
      }

      if (phone && phone !== req.patient.phone) {
        const existing = PatientModel.findByPhone(phone);
        if (existing && existing.id !== patientId) {
          return res.status(409).json({
            error: 'DUPLICATE_CONTACT',
            message: 'This phone number is already in use.',
          });
        }
      }

      const updates = {};
      if (name  !== undefined) updates.name  = name;
      if (age   !== undefined) updates.age   = parseInt(age, 10);
      if (email !== undefined) updates.email = email;
      if (phone !== undefined) updates.phone = phone;

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({
          error: 'NO_FIELDS',
          message: 'At least one field must be provided to update.',
        });
      }

      const updated = PatientModel.update(patientId, updates);
      return res.status(200).json({ patient: updated });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
