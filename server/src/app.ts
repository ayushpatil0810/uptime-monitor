import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env';
import { errorMiddleware } from './middleware/errorMiddleware';
import { apiRouter } from './routes';
import { ApiError } from './utils/ApiError';
import { logger } from './utils/logger';

export const app = express();

app.use(helmet());
app.use(cors({ origin: env.clientOrigin }));
app.use(morgan('dev', { stream: { write: (message) => logger.info(message.trimEnd()) } }));
app.use(express.json());

app.use('/api', apiRouter);
app.use(() => {
  throw new ApiError(404, 'Route not found');
});
app.use(errorMiddleware);
