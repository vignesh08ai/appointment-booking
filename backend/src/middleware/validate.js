'use strict';

const { sendError } = require('../utils/response');

/**
 * Returns an Express middleware that validates req[target] against a Joi schema.
 *
 * @param {import('joi').Schema} schema  - Joi schema to validate against
 * @param {'body'|'query'|'params'} [target='body'] - Request property to validate
 */
const validate = (schema, target = 'body') =>
  (req, res, next) => {
    const { error, value } = schema.validate(req[target], {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      return sendError(res, {
        message: 'Validation error',
        status: 400,
        code: 'VALIDATION_ERROR',
        details: error.details.map((d) => ({
          field: d.context?.key ?? d.path?.join('.'),
          message: d.message.replace(/['"]/g, ''),
        })),
      });
    }

    // Replace the target with the stripped/coerced value from Joi
    req[target] = value;
    return next();
  };

module.exports = { validate };
