import type { ErrorRequestHandler } from 'express';
import mongoose from 'mongoose';
import { ApiError } from '../utils/ApiError';
import { logger } from '../utils/logger';

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }

  if (error instanceof mongoose.Error.CastError) {
    return new ApiError(400, 'Validation failed', [{ field: error.path, message: 'Invalid value' }]);
  }

  if (error instanceof mongoose.Error.ValidationError) {
    const errors = Object.entries(error.errors).map(([field, issue]) => ({
      field,
      message: issue instanceof mongoose.Error.CastError ? 'Invalid value' : issue.message,
    }));
    return new ApiError(400, 'Validation failed', errors);
  }

  if (error instanceof Error && 'code' in error && error.code === 11000) {
    return new ApiError(409, 'Email is already registered');
  }

  if (error instanceof SyntaxError && 'type' in error && error.type === 'entity.parse.failed') {
    return new ApiError(400, 'Invalid JSON');
  }

  logger.error('Unexpected server error');
  return new ApiError(500, 'Internal server error');
}

export const errorMiddleware: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const { statusCode, message, errors } = toApiError(error);
  res.status(statusCode).json({ success: false, message, errors });
};
