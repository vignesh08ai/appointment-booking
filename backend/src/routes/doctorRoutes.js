'use strict';

const express = require('express');
const { query, param } = require('express-validator');

const DoctorModel      = require('../models/doctorModel');
const SlotModel        = require('../models/slotModel');
const { authenticate } = require('../middleware/auth');
const { validate }     = require('../middleware/errorHandler');

const router = express.Router();

// ─────────────────────────────────────────────
// GET /api/v1/doctors?specialty=Cardiology
// ─────────────────────────────────────────────
router.get(
  '/',
  authenticate,
  [
    query('specialty')
      .optional()
      .trim()
      .isLength({ min: 1, max: 100 })
      .withMessage('Specialty must be a non-empty string.'),
  ],
  validate,
  (req, res, next) => {
    try {
      const { specialty } = req.query;
      const doctors = DoctorModel.findAll(specialty || null);

      if (specialty && doctors.length === 0) {
        return res.status(200).json({
          doctors: [],
          message: `No doctors found for specialty: ${specialty}`,
        });
      }

      return res.status(200).json({ doctors });
    } catch (err) {
      next(err);
    }
  }
);

// ─────────────────────────────────────────────
// GET /api/v1/doctors/specialties
// ─────────────────────────────────────────────
router.get('/specialties', authenticate, (req, res, next) => {
  try {
    const specialties = DoctorModel.findSpecialties();
    return res.status(200).json({ specialties });
  } catch (err) {
    next(err);
  }
});

// ─────────────────────────────────────────────
// GET /api/v1/doctors/:doctorId/slots
// ─────────────────────────────────────────────
router.get(
  '/:doctorId/slots',
  authenticate,
  [
    param('doctorId')
      .isUUID()
      .withMessage('doctorId must be a valid UUID.'),
  ],
  validate,
  (req, res, next) => {
    try {
      const { doctorId } = req.params;

      const doctor = DoctorModel.findById(doctorId);
      if (!doctor) {
        return res.status(404).json({ error: 'NOT_FOUND', message: 'Doctor not found.' });
      }

      const slots = SlotModel.findAvailableByDoctor(doctorId);
      return res.status(200).json({ doctor, slots });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
