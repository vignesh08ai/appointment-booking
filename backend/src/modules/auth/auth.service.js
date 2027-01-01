'use strict';

const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../../config/database');
const { appConfig } = require('../../config/app');
const { signAccessToken, signRefreshToken, verifyRefreshToken } = require('../../utils/jwt');
const { AppError } = require('../../middleware/errorHandler');

/**
 * Hashes a token for safe storage (we never store the raw refresh token).
 * @param {string} token
 * @returns {string}
 */
const hashToken = (token) =>
  crypto.createHash('sha256').update(token).digest('hex');

/**
 * Calculates the expiry date for the refresh token from the config string (e.g. "7d").
 * @returns {string} ISO date string
 */
const refreshTokenExpiry = () => {
  const raw = appConfig.jwt.refreshExpiresIn; // e.g. "7d", "24h"
  const match = raw.match(/^(\d+)([smhd])$/);
  if (!match) throw new Error(`Invalid JWT_REFRESH_EXPIRES_IN: ${raw}`);
  const [, amount, unit] = match;
  const ms = { s: 1e3, m: 6e4, h: 36e5, d: 864e5 }[unit];
  return new Date(Date.now() + parseInt(amount, 10) * ms).toISOString();
};

// ─── Public service methods ────────────────────────────────────────────────────

const register = (email, password, fullName) => {
  const db = getDb();

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    throw new AppError('Email is already in use', 409, 'EMAIL_CONFLICT');
  }

  const hashedPassword = bcrypt.hashSync(password, appConfig.bcrypt.rounds);
  const userId = uuidv4();

  db.prepare(
    'INSERT INTO users (id, email, password, full_name) VALUES (?, ?, ?, ?)'
  ).run(userId, email, hashedPassword, fullName);

  const user = db
    .prepare('SELECT id, email, full_name, role, created_at FROM users WHERE id = ?')
    .get(userId);

  const accessToken = signAccessToken({ id: user.id, email: user.email, role: user.role });
  const refreshToken = _createRefreshToken(db, user.id);

  return { user, accessToken, refreshToken };
};

const login = (email, password) => {
  const db = getDb();

  const user = db
    .prepare('SELECT id, email, password, full_name, role, is_active FROM users WHERE email = ?')
    .get(email);

  if (!user || !bcrypt.compareSync(password, user.password)) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  if (!user.is_active) {
    throw new AppError('Account is deactivated', 403, 'ACCOUNT_DEACTIVATED');
  }

  const accessToken = signAccessToken({ id: user.id, email: user.email, role: user.role });
  const refreshToken = _createRefreshToken(db, user.id);

  const { password: _pw, ...safeUser } = user;
  return { user: safeUser, accessToken, refreshToken };
};

const refresh = (rawRefreshToken) => {
  const db = getDb();

  let decoded;
  try {
    decoded = verifyRefreshToken(rawRefreshToken);
  } catch {
    throw new AppError('Invalid or expired refresh token', 401, 'INVALID_REFRESH_TOKEN');
  }

  const tokenHash = hashToken(rawRefreshToken);
  const stored = db
    .prepare(
      'SELECT id, user_id, expires_at, revoked FROM refresh_tokens WHERE token_hash = ?'
    )
    .get(tokenHash);

  if (!stored || stored.revoked || new Date(stored.expires_at) < new Date()) {
    throw new AppError('Refresh token is invalid or has been revoked', 401, 'INVALID_REFRESH_TOKEN');
  }

  const user = db
    .prepare('SELECT id, email, role, is_active FROM users WHERE id = ?')
    .get(decoded.id);

  if (!user || !user.is_active) {
    throw new AppError('User not found or deactivated', 401, 'UNAUTHENTICATED');
  }

  // Rotate: revoke old token, issue new pair
  db.prepare('UPDATE refresh_tokens SET revoked = 1 WHERE id = ?').run(stored.id);

  const accessToken = signAccessToken({ id: user.id, email: user.email, role: user.role });
  const newRefreshToken = _createRefreshToken(db, user.id);

  return { accessToken, refreshToken: newRefreshToken };
};

const logout = (rawRefreshToken) => {
  if (!rawRefreshToken) return;
  const db = getDb();
  const tokenHash = hashToken(rawRefreshToken);
  db.prepare('UPDATE refresh_tokens SET revoked = 1 WHERE token_hash = ?').run(tokenHash);
};

// ─── Private helpers ──────────────────────────────────────────────────────────

const _createRefreshToken = (db, userId) => {
  // Clean up expired tokens for this user
  db.prepare(
    "DELETE FROM refresh_tokens WHERE user_id = ? AND (expires_at < datetime('now') OR revoked = 1)"
  ).run(userId);

  const rawToken = crypto.randomBytes(40).toString('hex');
  const tokenHash = hashToken(rawToken);
  const tokenId = uuidv4();
  const expiresAt = refreshTokenExpiry();

  db.prepare(
    'INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)'
  ).run(tokenId, userId, tokenHash, expiresAt);

  return rawToken;
};

module.exports = { register, login, refresh, logout };
