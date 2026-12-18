import { Router } from 'express';
import { body, param, query } from 'express-validator';
import * as monitorController from '../controllers/monitorController';
import { validateMiddleware } from '../middleware/validateMiddleware';
import { ALLOWED_INTERVALS } from '../models/Monitor';
import { asyncHandler } from '../utils/asyncHandler';

export const monitorRouter = Router();

const validateId = param('id').isMongoId().withMessage('Invalid monitor ID');

function monitorFields(partial: boolean) {
  const name = body('name')
    .isString()
    .withMessage('Name is required')
    .bail()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Name must be 2 to 100 characters');
  const url = body('url')
    .isString()
    .withMessage('URL is required')
    .bail()
    .trim()
    .isLength({ max: 2048 })
    .withMessage('URL must be at most 2048 characters')
    .bail()
    .isURL({ protocols: ['http', 'https'], require_protocol: true, require_tld: false })
    .withMessage('URL must be a valid HTTP or HTTPS URL');
  const interval = body('intervalMinutes')
    .custom((value: unknown) => ALLOWED_INTERVALS.some((minutes) => minutes === value))
    .withMessage('Interval must be 1, 5, 10, or 30 minutes');
  const active = body('isActive')
    .optional()
    .custom((value: unknown) => typeof value === 'boolean')
    .withMessage('Active must be a boolean');

  const requiredFields = partial
    ? [name.optional(), url.optional(), interval.optional()]
    : [name, url, interval];

  return [...requiredFields, active];
}

function paginationField(field: 'page' | 'limit', max: number) {
  return query(field)
    .optional()
    .isString()
    .withMessage(`${field} must be a single integer`)
    .bail()
    .isInt({ min: 1, max })
    .withMessage(`${field} must be an integer between 1 and ${max}`)
    .toInt();
}

monitorRouter.get('/', asyncHandler(monitorController.list));
monitorRouter.post(
  '/',
  monitorFields(false),
  validateMiddleware,
  asyncHandler(monitorController.create)
);
monitorRouter.get('/:id', validateId, validateMiddleware, asyncHandler(monitorController.getById));
monitorRouter.patch(
  '/:id',
  validateId,
  monitorFields(true),
  validateMiddleware,
  asyncHandler(monitorController.update)
);
monitorRouter.delete('/:id', validateId, validateMiddleware, asyncHandler(monitorController.remove));
monitorRouter.get(
  '/:id/checks',
  validateId,
  paginationField('page', Number.MAX_SAFE_INTEGER),
  paginationField('limit', 100),
  validateMiddleware,
  asyncHandler(monitorController.getChecks)
);
monitorRouter.post(
  '/:id/check-now',
  validateId,
  validateMiddleware,
  asyncHandler(monitorController.checkNow)
);
