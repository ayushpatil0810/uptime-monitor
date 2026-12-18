import { Router } from 'express';
import { authMiddleware } from '../middleware/authMiddleware';
import { authRouter } from './authRoutes';
import { monitorRouter } from './monitorRoutes';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({
    success: true,
    data: { status: 'ok', timestamp: new Date().toISOString() },
  });
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/monitors', authMiddleware, monitorRouter);
