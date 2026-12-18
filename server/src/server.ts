import { once } from 'node:events';
import type { Server } from 'node:http';
import mongoose from 'mongoose';
import { app } from './app';
import { connectDb } from './config/db';
import { env } from './config/env';
import { startScheduler, stopScheduler } from './services/schedulerService';
import { logger } from './utils/logger';

function closeHttpServer(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
    server.closeIdleConnections();
  });
}

function handleShutdown(server: Server): void {
  let shuttingDown = false;

  const shutdown = async () => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;

    const results = await Promise.allSettled([closeHttpServer(server), stopScheduler()]);
    try {
      await mongoose.disconnect();
      if (results.some(({ status }) => status === 'rejected')) {
        throw new Error('Could not stop the HTTP server or scheduler');
      }
      logger.info('Server shut down');
    } catch {
      logger.error('Server shutdown failed');
      process.exitCode = 1;
    }
  };

  process.once('SIGINT', () => void shutdown());
  process.once('SIGTERM', () => void shutdown());
}

async function startServer(): Promise<void> {
  try {
    await connectDb();
  } catch {
    logger.error('Could not connect to MongoDB. Check MONGO_URI and that MongoDB is running.');
    process.exitCode = 1;
    return;
  }

  const server = app.listen(env.port);
  try {
    await once(server, 'listening');
  } catch {
    logger.error(`Could not listen on port ${env.port}`);
    await mongoose.disconnect();
    process.exitCode = 1;
    return;
  }

  handleShutdown(server);
  if (env.nodeEnv !== 'test') {
    startScheduler();
  }
  logger.info(`Server listening on port ${env.port}`);
}

void startServer().catch(() => {
  logger.error('Server startup failed');
  process.exit(1);
});
