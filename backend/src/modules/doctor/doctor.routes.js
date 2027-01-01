'use strict';

const express = require('express');
const { query, param } = require('express-validator');
const { validate } = require('../../middleware/validate');
const { authenticate } = require('../../middleware/authenticate');
const doctorController = require('./doctor.controller');

const router = express.Router();

/**
 * GET /api/specialties  – Protected
 * Returns all distinct doctor specialties.
 */
router.get('/specialties', authenticate, doctorController.listSpecialties);

/**
 * GET /api/doctors?specialty=Cardiology  – Protected
 * Returns doctors filtered by specialty.
 */
router.get(
  '/',
  authenticate,
  [
    query('specialty')
      .optional()
      .trim()
      .notEmpty()
      .withMessage('specialty query param cannot be blank.'),
  ],
  validate,
  doctorController.listDoctors
);

/**
 * GET /api/doctors/:doctorId/slots  – Protected
 * Returns available (unbooked) slots for a doctor within the next 30 days.
 */
router.get(
  '/:doctorId/slots',
  authenticate,
  [
    param('doctorId').notEmpty().withMessage('doctorId is required.'),
  ],
  validate,
  doctorController.listSlots
);

module.exports = router;
