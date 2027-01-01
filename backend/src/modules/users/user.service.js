'use strict';

const bcrypt = require('bcryptjs');
const { getDb } = require('../../config/database');
const { appConfig } = require('../../config/app');
const { AppError } = require('../../middleware/errorHandler');

const SAFE_USER_FIELDS = 'id, email, full_name, role, avatar_url, is_active, created_at, updated_at';

const getProfile = (userId) => {
  const db = getDb();
  const user = db
    .prepare(`SELECT ${SAFE_USER_FIELDS} FROM users WHERE id = ?`)
    .get(userId);

  if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');
  return user;
};

const updateProfile = (userId, updates) => {
  const db = getDb();

  const fields = [];
  const values = [];

  if (updates.full_name !== undefined) {
    fields.push('full_name = ?');
    values.push(updates.full_name);
  }
  if (updates.avatar_url !== undefined) {
    fields.push('avatar_url = ?');
    values.push(updates.avatar_url);
  }

  if (fields.length === 0) {
    throw new AppError('No updatable fields provided', 400, 'BAD_REQUEST');
  }

  values.push(userId);
  db.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`).run(...values);

  return getProfile(userId);
};

const changePassword = (userId, currentPassword, newPassword) => {
  const db = getDb();

  const user = db.prepare('SELECT id, password FROM users WHERE id = ?').get(userId);
  if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

  if (!bcrypt.compareSync(currentPassword, user.password)) {
    throw new AppError('Current password is incorrect', 400, 'INVALID_PASSWORD');
  }

  const hashed = bcrypt.hashSync(newPassword, appConfig.bcrypt.rounds);
  db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hashed, userId);

  // Revoke all existing refresh tokens on password change
  db.prepare('UPDATE refresh_tokens SET revoked = 1 WHERE user_id = ?').run(userId);
};

module.exports = { getProfile, updateProfile, changePassword };
