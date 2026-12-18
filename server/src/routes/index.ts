import { Router } from 'express';
import { authRouter } from './authRoutes';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({
    success: true,
    data: { status: 'ok', timestamp: new Date().toISOString() },
  });
});

apiRouter.use('/auth', authRouter);
