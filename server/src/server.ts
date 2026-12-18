import { app } from './app';
import { connectDb } from './config/db';
import { env } from './config/env';
import { logger } from './utils/logger';

async function startServer(): Promise<void> {
  await connectDb();

  app.listen(env.port, (error) => {
    if (error) {
      logger.error(`Could not listen on port ${env.port}`);
      process.exit(1);
    }

    logger.info(`Server listening on port ${env.port}`);
  });
}

void startServer().catch(() => {
  logger.error('Could not connect to MongoDB. Check MONGO_URI and that MongoDB is running.');
  process.exit(1);
});
