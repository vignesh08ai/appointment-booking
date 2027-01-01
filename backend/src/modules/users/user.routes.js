'use strict';

const { Router } = require('express');
const userController = require('./user.controller');
const { authenticate } = require('../../middleware/authenticate');
const { validate } = require('../../middleware/validate');
const { updateProfileSchema, changePasswordSchema } = require('./user.schemas');

const router = Router();

// All user routes require authentication
router.use(authenticate);

// GET /api/users/me
router.get('/me', userController.getMe);

// PATCH /api/users/me
router.patch('/me', validate(updateProfileSchema), userController.updateMe);

// POST /api/users/me/change-password
router.post(
  '/me/change-password',
  validate(changePasswordSchema),
  userController.changePassword
);

module.exports = router;
