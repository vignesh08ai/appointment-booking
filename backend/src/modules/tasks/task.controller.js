'use strict';

const taskService = require('./task.service');
const { sendSuccess } = require('../../utils/response');

const list = (req, res, next) => {
  try {
    const projectId = req.params.projectId;
    const { status, priority, assignee_id, page, pageSize } = req.query;
    const result = taskService.listTasks(projectId, req.user.id, {
      status, priority, assignee_id, page, pageSize,
    });
    return sendSuccess(res, { data: result.tasks, meta: result.meta });
  } catch (err) {
    return next(err);
  }
};

const get = (req, res, next) => {
  try {
    const task = taskService.getTask(req.params.id, req.user.id);
    return sendSuccess(res, { data: task });
  } catch (err) {
    return next(err);
  }
};

const create = (req, res, next) => {
  try {
    const projectId = req.params.projectId;
    const task = taskService.createTask(projectId, req.user.id, req.body);
    return sendSuccess(res, { data: task, message: 'Task created', status: 201 });
  } catch (err) {
    return next(err);
  }
};

const update = (req, res, next) => {
  try {
    const task = taskService.updateTask(req.params.id, req.user.id, req.body);
    return sendSuccess(res, { data: task, message: 'Task updated' });
  } catch (err) {
    return next(err);
  }
};

const remove = (req, res, next) => {
  try {
    taskService.deleteTask(req.params.id, req.user.id);
    return sendSuccess(res, { message: 'Task deleted' });
  } catch (err) {
    return next(err);
  }
};

module.exports = { list, get, create, update, remove };
