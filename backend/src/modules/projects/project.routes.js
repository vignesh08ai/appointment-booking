'use strict';

const { Router } = require('express');
const projectController = require('./project.controller');
const { authenticate } = require('../../middleware/authenticate');
const { validate } = require('../../middleware/validate');
const {
  createProjectSchema,
  updateProjectSchema,
  listProjectsQuerySchema,
} = require('./project.schemas');
const taskRoutes = require('../tasks/task.routes');

const router = Router();

router.use(authenticate);

// GET  /api/projects
router.get('/', validate(listProjectsQuerySchema, 'query'), projectController.list);

// POST /api/projects
router.post('/', validate(createProjectSchema), projectController.create);

// GET  /api/projects/:id
router.get('/:id', projectController.get);

// PATCH /api/projects/:id
router.patch('/:id', validate(updateProjectSchema), projectController.update);

// DELETE /api/projects/:id
router.delete('/:id', projectController.remove);

// Nested tasks under a project: /api/projects/:projectId/tasks
router.use('/:projectId/tasks', taskRoutes);

module.exports = router;
