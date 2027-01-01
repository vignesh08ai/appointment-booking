'use strict';

const jwt = require('jsonwebtoken');
const { getDb } = require('../config/database');

/**
 * Express middleware – validates the Bearer JWT in the Authorization header.
 * Also checks the revoked_tokens table so logged-out tokens are rejected.
 *
 * On success, attaches req.patientId and req.tokenJti to the request.
 */
function authenticate(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ code: 'UNAUTHORIZED', message: 'Authentication required.' });
  }

  const token = authHeader.slice(7);
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    const code = err.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN';
    return res.status(401).json({ code, message: 'Invalid or expired token.' });
  }

  // Check revocation
  const revoked = getDb()
    .prepare('SELECT 1 FROM revoked_tokens WHERE jti = ?')
    .get(payload.jti);
  if (revoked) {
    return res.status(401).json({ code: 'TOKEN_REVOKED', message: 'Token has been revoked.' });
  }

  req.patientId = payload.sub;
  req.tokenJti  = payload.jti;
  next();
}

module.exports = { authenticate };
