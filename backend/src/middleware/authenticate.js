'use strict';

const { verifyAccessToken } = require('../utils/jwt');
const { sendError } = require('../utils/response');
const { getDb } = require('../config/database');

/**
 * Extracts the Bearer token from the Authorization header.
 * @param {import('express').Request} req
 * @returns {string|null}
 */
const extractBearerToken = (req) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  return authHeader.slice(7);
};

/**
 * Verifies the JWT access token and attaches the decoded user to req.user.
 * Returns 401 if the token is missing or invalid.
 */
const authenticate = (req, res, next) => {
  const token = extractBearerToken(req);

  if (!token) {
    return sendError(res, {
      message: 'Authentication required — provide a Bearer token',
      status: 401,
      code: 'UNAUTHENTICATED',
    });
  }

  try {
    const decoded = verifyAccessToken(token);

    // Check user still exists and is active in DB
    const db = getDb();
    const user = db
      .prepare('SELECT id, email, role, is_active FROM users WHERE id = ?')
      .get(decoded.id);

    if (!user || !user.is_active) {
      return sendError(res, {
        message: 'User not found or deactivated',
        status: 401,
        code: 'UNAUTHENTICATED',
      });
    }

    req.user = { id: user.id, email: user.email, role: user.role };
    return next();
  } catch (err) {
    // JsonWebTokenError, TokenExpiredError → handled by globalErrorHandler
    return next(err);
  }
};

/**
 * Authorisation middleware — restricts access to users with specific roles.
 * @param {...string} roles
 */
const authorize = (...roles) =>
  (req, res, next) => {
    if (!req.user) {
      return sendError(res, {
        message: 'Authentication required',
        status: 401,
        code: 'UNAUTHENTICATED',
      });
    }
    if (!roles.includes(req.user.role)) {
      return sendError(res, {
        message: 'Insufficient permissions',
        status: 403,
        code: 'FORBIDDEN',
      });
    }
    return next();
  };

module.exports = { authenticate, authorize };
