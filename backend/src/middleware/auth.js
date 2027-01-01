'use strict';

const { verifyToken } = require('../utils/jwt');
const { Patient } = require('../models');

/**
 * Middleware: verifies Bearer JWT and attaches patient to req.patient.
 */
async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ status: 'error', message: 'Authentication required. Please log in.' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyToken(token);

    const patient = await Patient.findByPk(decoded.id);
    if (!patient) {
      return res.status(401).json({ status: 'error', message: 'Patient account not found.' });
    }

    req.patient = patient;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ status: 'error', message: 'Session expired. Please log in again.' });
    }
    return res.status(401).json({ status: 'error', message: 'Invalid authentication token.' });
  }
}

module.exports = { authenticate };
