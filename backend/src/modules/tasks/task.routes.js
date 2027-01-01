'use strict';

const { Router } = require('express');
const taskController = require('./task.controller');
const { authenticate } = require('../../middleware/authenticate');
const { validate } = require('../../middleware/validate');
const { createTaskSchema, updateTaskSchema, listTasksQuerySchema } = require('./task.schemas');

// Router with mergeParams to access :projectId from parent
const projectTaskRouter = Router({ mergeParams: true });
projectTaskRouter.use(authenticate);

// GET  /api/projects/:projectId/tasks
projectTaskRouter.get('/', validate(listTasksQuerySchema, 'query'), taskController.list);

// POST /api/projects/:projectId/tasks
projectTaskRouter.post('/', validate(createTaskSchema), taskController.create);

// Standalone task router (mounted at /api/tasks)
const taskRouter = Router();
taskRouter.use(authenticate);

// GET  /api/tasks/:id
taskRouter.get('/:id', taskController.get);

// PATCH /api/tasks/:id
taskRouter.patch('/:id', validate(updateTaskSchema), taskController.update);

// DELETE /api/tasks/:id
taskRouter.delete('/:id', taskController.remove);

module.exports = projectTaskRouter;
module.exports.taskRouter = taskRouter;
