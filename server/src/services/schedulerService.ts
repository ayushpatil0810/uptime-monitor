import cron, { type ScheduledTask } from 'node-cron';
import { Monitor } from '../models/Monitor';
import { logger } from '../utils/logger';
import { checkMonitor } from './pingService';

let scheduledTask: ScheduledTask | undefined;
let activeRun: Promise<void> | undefined;

export async function findDueMonitors(now = new Date()) {
  return Monitor.find({
    isActive: true,
    $or: [
      { lastCheckedAt: null },
      {
        $expr: {
          $lte: [{ $add: ['$lastCheckedAt', { $multiply: ['$intervalMinutes', 60_000] }] }, now],
        },
      },
    ],
  });
}

async function checkDueMonitors(): Promise<void> {
  const monitors = await findDueMonitors();
  const results = await Promise.allSettled(monitors.map((monitor) => checkMonitor(monitor)));
  const failureCount = results.filter(({ status }) => status === 'rejected').length;
  if (failureCount) {
    logger.error(`Scheduled checks failed for ${failureCount} monitor(s)`);
  }
}

export async function runDueChecks(): Promise<void> {
  if (!activeRun) {
    activeRun = checkDueMonitors().finally(() => {
      activeRun = undefined;
    });
  }
  await activeRun;
}

export function startScheduler(): void {
  if (scheduledTask) {
    return;
  }

  scheduledTask = cron.schedule('*/5 * * * * *', async () => {
    try {
      await runDueChecks();
    } catch {
      logger.error('Could not load monitors for scheduled checks');
    }
  });
  logger.info('Monitor scheduler started');
}

export async function stopScheduler(): Promise<void> {
  const task = scheduledTask;
  scheduledTask = undefined;
  await task?.destroy();
  // Let any writes from the current tick finish before closing the database.
  await Promise.allSettled([activeRun]);
}
