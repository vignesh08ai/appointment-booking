'use strict';

const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../../config/database');
const { AppError } = require('../../middleware/errorHandler');
const { buildPaginationMeta } = require('../../utils/response');

const assertProjectAccess = (db, projectId, userId) => {
  const project = db
    .prepare('SELECT id, owner_id FROM projects WHERE id = ?')
    .get(projectId);

  if (!project) throw new AppError('Project not found', 404, 'NOT_FOUND');

  const isMember = db
    .prepare('SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?')
    .get(projectId, userId);

  if (!isMember && project.owner_id !== userId) {
    throw new AppError('Access denied', 403, 'FORBIDDEN');
  }

  return project;
};

const listProjects = (userId, { status, page = 1, pageSize = 20 } = {}) => {
  const db = getDb();

  let whereClause = 'WHERE pm.user_id = ?';
  const params = [userId];

  if (status) {
    whereClause += ' AND p.status = ?';
    params.push(status);
  }

  const countRow = db
    .prepare(
      `SELECT COUNT(*) AS total
       FROM projects p
       JOIN project_members pm ON pm.project_id = p.id
       ${whereClause}`
    )
    .get(...params);

  const offset = (page - 1) * pageSize;
  const projects = db
    .prepare(
      `SELECT p.id, p.name, p.description, p.status, p.owner_id, p.created_at, p.updated_at,
              u.full_name AS owner_name
       FROM projects p
       JOIN project_members pm ON pm.project_id = p.id
       JOIN users u ON u.id = p.owner_id
       ${whereClause}
       ORDER BY p.updated_at DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, pageSize, offset);

  return {
    projects,
    meta: buildPaginationMeta(countRow.total, page, pageSize),
  };
};

const getProject = (projectId, userId) => {
  const db = getDb();
  assertProjectAccess(db, projectId, userId);

  const project = db
    .prepare(
      `SELECT p.id, p.name, p.description, p.status, p.owner_id, p.created_at, p.updated_at,
              u.full_name AS owner_name
       FROM projects p
       JOIN users u ON u.id = p.owner_id
       WHERE p.id = ?`
    )
    .get(projectId);

  const members = db
    .prepare(
      `SELECT u.id, u.full_name, u.email, u.avatar_url, pm.role, pm.joined_at
       FROM project_members pm
       JOIN users u ON u.id = pm.user_id
       WHERE pm.project_id = ?`
    )
    .all(projectId);

  return { ...project, members };
};

const createProject = (userId, { name, description }) => {
  const db = getDb();
  const projectId = uuidv4();

  db.transaction(() => {
    db.prepare(
      'INSERT INTO projects (id, name, description, owner_id) VALUES (?, ?, ?, ?)'
    ).run(projectId, name, description ?? null, userId);

    // Owner is automatically a member with 'owner' role
    db.prepare(
      'INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)'
    ).run(projectId, userId, 'owner');
  })();

  return getProject(projectId, userId);
};

const updateProject = (projectId, userId, updates) => {
  const db = getDb();
  const project = assertProjectAccess(db, projectId, userId);

  if (project.owner_id !== userId) {
    throw new AppError('Only the project owner can update it', 403, 'FORBIDDEN');
  }

  const fields = [];
  const values = [];

  if (updates.name !== undefined) { fields.push('name = ?'); values.push(updates.name); }
  if (updates.description !== undefined) { fields.push('description = ?'); values.push(updates.description); }
  if (updates.status !== undefined) { fields.push('status = ?'); values.push(updates.status); }

  if (fields.length === 0) throw new AppError('No updatable fields provided', 400, 'BAD_REQUEST');

  values.push(projectId);
  db.prepare(`UPDATE projects SET ${fields.join(', ')} WHERE id = ?`).run(...values);

  return getProject(projectId, userId);
};

const deleteProject = (projectId, userId) => {
  const db = getDb();
  const project = assertProjectAccess(db, projectId, userId);

  if (project.owner_id !== userId) {
    throw new AppError('Only the project owner can delete it', 403, 'FORBIDDEN');
  }

  db.prepare('DELETE FROM projects WHERE id = ?').run(projectId);
};

module.exports = { listProjects, getProject, createProject, updateProject, deleteProject };
