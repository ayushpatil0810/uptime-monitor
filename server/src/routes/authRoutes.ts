import { Router } from 'express';
import { body } from 'express-validator';
import * as authController from '../controllers/authController';
import { authMiddleware } from '../middleware/authMiddleware';
import { rateLimitMiddleware } from '../middleware/rateLimitMiddleware';
import { validateMiddleware } from '../middleware/validateMiddleware';
import { asyncHandler } from '../utils/asyncHandler';

export const authRouter = Router();

function validateEmail() {
  return body('email')
    .isString()
    .withMessage('Valid email required')
    .bail()
    .trim()
    .isEmail()
    .withMessage('Valid email required');
}

authRouter.post(
  '/register',
  rateLimitMiddleware,
  body('name')
    .isString()
    .withMessage('Name is required')
    .bail()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Name must be 2 to 80 characters'),
  validateEmail(),
  body('password')
    .isString()
    .withMessage('Password is required')
    .bail()
    .isLength({ min: 8, max: 72 })
    .withMessage('Password must be 8 to 72 characters'),
  validateMiddleware,
  asyncHandler(authController.register)
);

authRouter.post(
  '/login',
  rateLimitMiddleware,
  validateEmail(),
  body('password')
    .isString()
    .withMessage('Password is required')
    .bail()
    .notEmpty()
    .withMessage('Password is required'),
  validateMiddleware,
  asyncHandler(authController.login)
);

authRouter.get('/me', authMiddleware, asyncHandler(authController.me));
