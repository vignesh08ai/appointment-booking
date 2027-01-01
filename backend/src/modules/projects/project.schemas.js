'use strict';

const Joi = require('joi');

const createProjectSchema = Joi.object({
  name: Joi.string().min(1).max(200).trim().required(),
  description: Joi.string().max(2000).trim().allow('', null),
});

const updateProjectSchema = Joi.object({
  name: Joi.string().min(1).max(200).trim(),
  description: Joi.string().max(2000).trim().allow('', null),
  status: Joi.string().valid('active', 'archived', 'completed'),
}).min(1);

const listProjectsQuerySchema = Joi.object({
  status: Joi.string().valid('active', 'archived', 'completed'),
  page: Joi.number().integer().min(1).default(1),
  pageSize: Joi.number().integer().min(1).max(100).default(20),
});

module.exports = { createProjectSchema, updateProjectSchema, listProjectsQuerySchema };
