import type { RequestHandler } from 'express';
import { validationResult } from 'express-validator';
import { ApiError } from '../utils/ApiError';

export const validateMiddleware: RequestHandler = (req, _res, next) => {
  const result = validationResult(req);

  if (!result.isEmpty()) {
    const errors = result.array().map((error) => ({
      field: error.type === 'field' ? error.path : 'request',
      message: typeof error.msg === 'string' ? error.msg : 'Invalid value',
    }));
    throw new ApiError(400, 'Validation failed', errors);
  }

  next();
};
