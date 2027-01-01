'use strict';

const express = require('express');
const { body, param } = require('express-validator');

const apptService      = require('../services/appointmentService');
const AppointmentModel = require('../models/appointmentModel');
const { authenticate } = require('../middleware/auth');
const { validate }     = require('../middleware/errorHandler');

const router = express.Router();

// ─────────────────────────────────────────────
// POST /api/v1/appointments
// Book a slot
// ─────────────────────────────────────────────
router.post(
  '/',
  authenticate,
  [
    body('slotId')
      .isUUID()
      .withMessage('slotId must be a valid UUID.'),
  ],
  validate,
  (req, res, next) => {
    try {
      const appointment = apptService.bookSlot(req.patient.id, req.body.slotId);
      return res.status(201).json({ appointment });
    } catch (err) {
      if (err.code === 'SLOT_TAKEN') {
        return res.status(409).json({ error: 'SLOT_TAKEN', message: err.message });
      }
      next(err);
    }
  }
);

// ─────────────────────────────────────────────
// GET /api/v1/appointments
// List appointments for the current patient
// ─────────────────────────────────────────────
router.get('/', authenticate, (req, res, next) => {
  try {
    const { status } = req.query;
    const appointments = AppointmentModel.findByPatient(req.patient.id, status || null);
    return res.status(200).json({ appointments });
  } catch (err) {
    next(err);
  }
});

// ─────────────────────────────────────────────
// POST /api/v1/appointments/:id/cancel
// Cancel an appointment
// ─────────────────────────────────────────────
router.post(
  '/:id/cancel',
  authenticate,
  [
    param('id')
      .isUUID()
      .withMessage('Appointment id must be a valid UUID.'),
  ],
  validate,
  (req, res, next) => {
    try {
      const appointment = apptService.cancelAppointment(req.patient.id, req.params.id);
      return res.status(200).json({ appointment });
    } catch (err) {
      if (err.code === 'CUTOFF_VIOLATION') {
        return res.status(403).json({ error: 'CUTOFF_VIOLATION', message: err.message });
      }
      next(err);
    }
  }
);

// ─────────────────────────────────────────────
// POST /api/v1/appointments/:id/reschedule
// Reschedule to a new slot
// ─────────────────────────────────────────────
router.post(
  '/:id/reschedule',
  authenticate,
  [
    param('id')
      .isUUID()
      .withMessage('Appointment id must be a valid UUID.'),
    body('newSlotId')
      .isUUID()
      .withMessage('newSlotId must be a valid UUID.'),
  ],
  validate,
  (req, res, next) => {
    try {
      const appointment = apptService.rescheduleAppointment(
        req.patient.id,
        req.params.id,
        req.body.newSlotId
      );
      return res.status(200).json({ appointment });
    } catch (err) {
      if (err.code === 'CUTOFF_VIOLATION') {
        return res.status(403).json({ error: 'CUTOFF_VIOLATION', message: err.message });
      }
      if (err.code === 'SLOT_TAKEN') {
        return res.status(409).json({ error: 'SLOT_TAKEN', message: err.message });
      }
      next(err);
    }
  }
);

module.exports = router;
