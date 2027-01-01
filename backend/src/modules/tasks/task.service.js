'use strict';

const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../../config/database');
const { AppError } = require('../../middleware/errorHandler');
const { buildPaginationMeta } = require('../../utils/response');

const assertProjectMember = (db, projectId, userId) => {
  const member = db
    .prepare('SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?')
    .get(projectId, userId);

  if (!member) {
    // Check if project even exists
    const project = db.prepare('SELECT id FROM projects WHERE id = ?').get(projectId);
    if (!project) throw new AppError('Project not found', 404, 'NOT_FOUND');
    throw new AppError('Access denied', 403, 'FORBIDDEN');
  }
};

const listTasks = (projectId, userId, { status, priority, assignee_id, page = 1, pageSize = 50 } = {}) => {
  const db = getDb();
  assertProjectMember(db, projectId, userId);

  const conditions = ['t.project_id = ?'];
  const params = [projectId];

  if (status) { conditions.push('t.status = ?'); params.push(status); }
  if (priority) { conditions.push('t.priority = ?'); params.push(priority); }
  if (assignee_id) { conditions.push('t.assignee_id = ?'); params.push(assignee_id); }

  const where = `WHERE ${conditions.join(' AND ')}`;

  const countRow = db
    .prepare(`SELECT COUNT(*) AS total FROM tasks t ${where}`)
    .get(...params);

  const offset = (page - 1) * pageSize;
  const tasks = db
    .prepare(
      `SELECT t.id, t.title, t.description, t.status, t.priority,
              t.assignee_id, t.due_date, t.sort_order, t.created_by,
              t.created_at, t.updated_at,
              u.full_name AS assignee_name,
              u.avatar_url AS assignee_avatar
       FROM tasks t
       LEFT JOIN users u ON u.id = t.assignee_id
       ${where}
       ORDER BY t.sort_order ASC, t.created_at ASC
       LIMIT ? OFFSET ?`
    )
    .all(...params, pageSize, offset);

  return {
    tasks,
    meta: buildPaginationMeta(countRow.total, page, pageSize),
  };
};

const getTask = (taskId, userId) => {
  const db = getDb();

  const task = db
    .prepare(
      `SELECT t.*, u.full_name AS assignee_name, u.avatar_url AS assignee_avatar
       FROM tasks t
       LEFT JOIN users u ON u.id = t.assignee_id
       WHERE t.id = ?`
    )
    .get(taskId);

  if (!task) throw new AppError('Task not found', 404, 'NOT_FOUND');
  assertProjectMember(db, task.project_id, userId);

  return task;
};

const createTask = (projectId, userId, taskData) => {
  const db = getDb();
  assertProjectMember(db, projectId, userId);

  // Validate assignee is a project member if provided
  if (taskData.assignee_id) {
    const assigneeMember = db
      .prepare('SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?')
      .get(projectId, taskData.assignee_id);
    if (!assigneeMember) {
      throw new AppError('Assignee is not a member of this project', 400, 'INVALID_ASSIGNEE');
    }
  }

  const taskId = uuidv4();
  db.prepare(
    `INSERT INTO tasks (id, project_id, title, description, status, priority, assignee_id, due_date, sort_order, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    taskId,
    projectId,
    taskData.title,
    taskData.description ?? null,
    taskData.status ?? 'todo',
    taskData.priority ?? 'medium',
    taskData.assignee_id ?? null,
    taskData.due_date ?? null,
    taskData.sort_order ?? 0,
    userId
  );

  return getTask(taskId, userId);
};

const updateTask = (taskId, userId, updates) => {
  const db = getDb();
  const task = getTask(taskId, userId);

  if (updates.assignee_id !== undefined && updates.assignee_id !== null) {
    const assigneeMember = db
      .prepare('SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?')
      .get(task.project_id, updates.assignee_id);
    if (!assigneeMember) {
      throw new AppError('Assignee is not a member of this project', 400, 'INVALID_ASSIGNEE');
    }
  }

  const fields = [];
  const values = [];
  const allowed = ['title', 'description', 'status', 'priority', 'assignee_id', 'due_date', 'sort_order'];

  for (const key of allowed) {
    if (key in updates) {
      fields.push(`${key} = ?`);
      values.push(updates[key]);
    }
  }

  if (fields.length === 0) throw new AppError('No updatable fields provided', 400, 'BAD_REQUEST');

  values.push(taskId);
  db.prepare(`UPDATE tasks SET ${fields.join(', ')} WHERE id = ?`).run(...values);

  return getTask(taskId, userId);
};

const deleteTask = (taskId, userId) => {
  const db = getDb();
  getTask(taskId, userId); // verifies existence and access
  db.prepare('DELETE FROM tasks WHERE id = ?').run(taskId);
};

module.exports = { listTasks, getTask, createTask, updateTask, deleteTask };
