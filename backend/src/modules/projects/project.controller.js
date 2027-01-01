'use strict';

const projectService = require('./project.service');
const { sendSuccess } = require('../../utils/response');

const list = (req, res, next) => {
  try {
    const { status, page, pageSize } = req.query;
    const result = projectService.listProjects(req.user.id, { status, page, pageSize });
    return sendSuccess(res, { data: result.projects, meta: result.meta });
  } catch (err) {
    return next(err);
  }
};

const get = (req, res, next) => {
  try {
    const project = projectService.getProject(req.params.id, req.user.id);
    return sendSuccess(res, { data: project });
  } catch (err) {
    return next(err);
  }
};

const create = (req, res, next) => {
  try {
    const project = projectService.createProject(req.user.id, req.body);
    return sendSuccess(res, { data: project, message: 'Project created', status: 201 });
  } catch (err) {
    return next(err);
  }
};

const update = (req, res, next) => {
  try {
    const project = projectService.updateProject(req.params.id, req.user.id, req.body);
    return sendSuccess(res, { data: project, message: 'Project updated' });
  } catch (err) {
    return next(err);
  }
};

const remove = (req, res, next) => {
  try {
    projectService.deleteProject(req.params.id, req.user.id);
    return sendSuccess(res, { message: 'Project deleted', status: 200 });
  } catch (err) {
    return next(err);
  }
};

module.exports = { list, get, create, update, remove };
