'use strict';

const Joi = require('joi');

const createTaskSchema = Joi.object({
  title: Joi.string().min(1).max(500).trim().required(),
  description: Joi.string().max(5000).trim().allow('', null),
  status: Joi.string().valid('todo', 'in_progress', 'in_review', 'done').default('todo'),
  priority: Joi.string().valid('low', 'medium', 'high', 'critical').default('medium'),
  assignee_id: Joi.string().uuid().allow(null),
  due_date: Joi.string().isoDate().allow(null),
  sort_order: Joi.number().integer().min(0).default(0),
});

const updateTaskSchema = Joi.object({
  title: Joi.string().min(1).max(500).trim(),
  description: Joi.string().max(5000).trim().allow('', null),
  status: Joi.string().valid('todo', 'in_progress', 'in_review', 'done'),
  priority: Joi.string().valid('low', 'medium', 'high', 'critical'),
  assignee_id: Joi.string().uuid().allow(null),
  due_date: Joi.string().isoDate().allow(null),
  sort_order: Joi.number().integer().min(0),
}).min(1);

const listTasksQuerySchema = Joi.object({
  status: Joi.string().valid('todo', 'in_progress', 'in_review', 'done'),
  priority: Joi.string().valid('low', 'medium', 'high', 'critical'),
  assignee_id: Joi.string().uuid(),
  page: Joi.number().integer().min(1).default(1),
  pageSize: Joi.number().integer().min(1).max(100).default(50),
});

module.exports = { createTaskSchema, updateTaskSchema, listTasksQuerySchema };
