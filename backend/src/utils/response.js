'use strict';

const sendSuccess = (res, { status = 200, message, data } = {}) => {
  const body = { status: 'success', message };
  if (data !== undefined) body.data = data;
  return res.status(status).json(body);
};

const sendError = (res, { status = 500, message, code, details } = {}) => {
  const body = { status: 'error', message };
  if (code !== undefined) body.code = code;
  if (details !== undefined) body.details = details;
  return res.status(status).json(body);
};

module.exports = { sendSuccess, sendError };
