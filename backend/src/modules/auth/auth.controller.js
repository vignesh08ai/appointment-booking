'use strict';

const authService = require('./auth.service');
const { sendSuccess } = require('../../utils/response');

const register = (req, res, next) => {
  try {
    const { email, password, full_name } = req.body;
    const result = authService.register(email, password, full_name);
    return sendSuccess(res, {
      data: { user: result.user, accessToken: result.accessToken, refreshToken: result.refreshToken },
      message: 'Registration successful',
      status: 201,
    });
  } catch (err) {
    return next(err);
  }
};

const login = (req, res, next) => {
  try {
    const { email, password } = req.body;
    const result = authService.login(email, password);
    return sendSuccess(res, {
      data: { user: result.user, accessToken: result.accessToken, refreshToken: result.refreshToken },
      message: 'Login successful',
    });
  } catch (err) {
    return next(err);
  }
};

const refresh = (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    const tokens = authService.refresh(refreshToken);
    return sendSuccess(res, {
      data: tokens,
      message: 'Tokens refreshed',
    });
  } catch (err) {
    return next(err);
  }
};

const logout = (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    authService.logout(refreshToken);
    return sendSuccess(res, { message: 'Logged out successfully', status: 200 });
  } catch (err) {
    return next(err);
  }
};

module.exports = { register, login, refresh, logout };
