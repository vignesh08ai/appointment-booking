'use strict';

const express = require('express');
const { body } = require('express-validator');
const { validate } = require('../../middleware/validate');
const { authenticate } = require('../../middleware/authenticate');
const authController = require('./auth.controller');

const router = express.Router();

/**
 * POST /api/auth/login
 * Public – exchanges credentials for a JWT.
 */
router.post(
  '/login',
  [
    body('email').isEmail().withMessage('Valid email is required.').normalizeEmail(),
    body('password').notEmpty().withMessage('Password is required.'),
  ],
  validate,
  authController.login
);

/**
 * POST /api/auth/logout
 * Protected – revokes the current token.
 */
router.post('/logout', authenticate, authController.logout);

module.exports = router;
