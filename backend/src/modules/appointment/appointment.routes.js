'use strict';

const express = require('express');
const { body, param } = require('express-validator');
const { validate } = require('../../middleware/validate');
const { authenticate } = require('../../middleware/authenticate');
const appointmentController = require('./appointment.controller');

const router = express.Router();

// All appointment routes require authentication
router.use(authenticate);

/**
 * POST /api/appointments
 * Books a slot for the authenticated patient.
 */
router.post(
  '/',
  [
    body('doctorId').notEmpty().withMessage('doctorId is required.'),
    body('slotId').notEmpty().withMessage('slotId is required.'),
  ],
  validate,
  appointmentController.book
);

/**
 * GET /api/appointments
 * Lists upcoming CONFIRMED appointments for the authenticated patient.
 */
router.get('/', appointmentController.list);

/**
 * POST /api/appointments/:id/cancel
 * Cancels an appointment (allowed only >= 2 hours before start_time).
 */
router.post(
  '/:id/cancel',
  [param('id').notEmpty().withMessage('Appointment id is required.')],
  validate,
  appointmentController.cancel
);

/**
 * POST /api/appointments/:id/reschedule
 * Reschedules an appointment to a new slot (allowed only >= 2 hours before current start_time).
 */
router.post(
  '/:id/reschedule',
  [
    param('id').notEmpty().withMessage('Appointment id is required.'),
    body('newSlotId').notEmpty().withMessage('newSlotId is required.'),
  ],
  validate,
  appointmentController.reschedule
);

module.exports = router;
