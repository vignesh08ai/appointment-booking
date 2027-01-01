'use strict';

const { Router } = require('express');
const authController = require('./auth.controller');
const { validate } = require('../../middleware/validate');
const { authRateLimiter } = require('../../middleware/rateLimiter');
const { registerSchema, loginSchema, refreshSchema } = require('./auth.schemas');

const router = Router();

// POST /api/auth/register
router.post(
  '/register',
  authRateLimiter,
  validate(registerSchema),
  authController.register
);

// POST /api/auth/login
router.post(
  '/login',
  authRateLimiter,
  validate(loginSchema),
  authController.login
);

// POST /api/auth/refresh
router.post(
  '/refresh',
  validate(refreshSchema),
  authController.refresh
);

// POST /api/auth/logout
router.post(
  '/logout',
  authController.logout
);

module.exports = router;
