'use strict';

const jwt = require('jsonwebtoken');
const config = require('../config');
const PatientModel = require('../models/patientModel');

/**
 * authenticate — Express middleware.
 * Expects: Authorization: Bearer <token>
 * Attaches the patient record to req.patient on success.
 */
const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'UNAUTHORIZED',
      message: 'Authentication token required.',
    });
  }

  const token = authHeader.split(' ')[1];

  try {
    const payload = jwt.verify(token, config.jwt.secret);
    const patient = PatientModel.findById(payload.sub);

    if (!patient) {
      return res.status(401).json({
        error: 'UNAUTHORIZED',
        message: 'Token is no longer valid.',
      });
    }

    req.patient = patient;
    next();
  } catch (err) {
    return res.status(401).json({
      error: 'UNAUTHORIZED',
      message: 'Invalid or expired token.',
    });
  }
};

module.exports = { authenticate };
