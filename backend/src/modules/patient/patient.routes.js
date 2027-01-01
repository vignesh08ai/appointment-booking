'use strict';

const express = require('express');
const { body } = require('express-validator');
const { validate } = require('../../middleware/validate');
const { authenticate } = require('../../middleware/authenticate');
const patientController = require('./patient.controller');

const router = express.Router();

/**
 * POST /api/patients/register  – Public
 * Creates a new patient account.
 */
router.post(
  '/register',
  [
    body('name').trim().notEmpty().withMessage('Name is required.'),
    body('age')
      .isInt({ min: 1, max: 129 })
      .withMessage('Age must be a whole number between 1 and 129.'),
    body('email')
      .isEmail().withMessage('A valid email address is required.')
      .normalizeEmail(),
    body('phone')
      .matches(/^\+?[1-9]\d{6,14}$/)
      .withMessage('Phone must be a valid international number (7–15 digits, optional leading +).'),
    body('password')
      .isLength({ min: 8 })
      .withMessage('Password must be at least 8 characters.')
      .matches(/[A-Z]/).withMessage('Password must contain at least one uppercase letter.')
      .matches(/[0-9]/).withMessage('Password must contain at least one digit.'),
    body('preferredNotificationChannel')
      .optional()
      .isIn(['EMAIL', 'SMS'])
      .withMessage('Preferred channel must be EMAIL or SMS.'),
  ],
  validate,
  patientController.register
);

/**
 * GET /api/patients/me  – Protected
 * Returns the authenticated patient's profile.
 */
router.get('/me', authenticate, patientController.getProfile);

/**
 * PUT /api/patients/me  – Protected
 * Updates the authenticated patient's contact details.
 */
router.put(
  '/me',
  authenticate,
  [
    body('name').optional().trim().notEmpty().withMessage('Name cannot be empty.'),
    body('age')
      .optional()
      .isInt({ min: 1, max: 129 })
      .withMessage('Age must be a whole number between 1 and 129.'),
    body('email')
      .optional()
      .isEmail().withMessage('A valid email address is required.')
      .normalizeEmail(),
    body('phone')
      .optional()
      .matches(/^\+?[1-9]\d{6,14}$/)
      .withMessage('Phone must be a valid international number.'),
    body('preferredNotificationChannel')
      .optional()
      .isIn(['EMAIL', 'SMS'])
      .withMessage('Preferred channel must be EMAIL or SMS.'),
  ],
  validate,
  patientController.updateProfile
);

module.exports = router;
