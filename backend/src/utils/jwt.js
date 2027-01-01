'use strict';

const jwt = require('jsonwebtoken');
const { appConfig } = require('../config/app');

/**
 * Signs an access token.
 * @param {{ id: string, email: string, role: string }} payload
 * @returns {string}
 */
const signAccessToken = (payload) =>
  jwt.sign(payload, appConfig.jwt.secret, {
    expiresIn: appConfig.jwt.expiresIn,
    issuer: 'codemie-api',
    audience: 'codemie-client',
  });

/**
 * Signs a refresh token.
 * @param {{ id: string }} payload
 * @returns {string}
 */
const signRefreshToken = (payload) =>
  jwt.sign(payload, appConfig.jwt.refreshSecret, {
    expiresIn: appConfig.jwt.refreshExpiresIn,
    issuer: 'codemie-api',
    audience: 'codemie-client',
  });

/**
 * Verifies an access token.
 * @param {string} token
 * @returns {{ id: string, email: string, role: string, iat: number, exp: number }}
 */
const verifyAccessToken = (token) =>
  jwt.verify(token, appConfig.jwt.secret, {
    issuer: 'codemie-api',
    audience: 'codemie-client',
  });

/**
 * Verifies a refresh token.
 * @param {string} token
 * @returns {{ id: string, iat: number, exp: number }}
 */
const verifyRefreshToken = (token) =>
  jwt.verify(token, appConfig.jwt.refreshSecret, {
    issuer: 'codemie-api',
    audience: 'codemie-client',
  });

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
};
