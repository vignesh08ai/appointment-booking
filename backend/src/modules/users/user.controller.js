'use strict';

const userService = require('./user.service');
const { sendSuccess } = require('../../utils/response');

const getMe = (req, res, next) => {
  try {
    const user = userService.getProfile(req.user.id);
    return sendSuccess(res, { data: user });
  } catch (err) {
    return next(err);
  }
};

const updateMe = (req, res, next) => {
  try {
    const user = userService.updateProfile(req.user.id, req.body);
    return sendSuccess(res, { data: user, message: 'Profile updated' });
  } catch (err) {
    return next(err);
  }
};

const changePassword = (req, res, next) => {
  try {
    userService.changePassword(req.user.id, req.body.current_password, req.body.new_password);
    return sendSuccess(res, { message: 'Password changed successfully' });
  } catch (err) {
    return next(err);
  }
};

module.exports = { getMe, updateMe, changePassword };
