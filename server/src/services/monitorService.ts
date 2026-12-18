import type { Types } from 'mongoose';
import { CheckResult } from '../models/CheckResult';
import { Monitor } from '../models/Monitor';
import { ApiError } from '../utils/ApiError';
import { logger } from '../utils/logger';
import { validateUrlForSsrf } from '../utils/ssrfGuard';
import { checkMonitor } from './pingService';

const DAY_MS = 24 * 60 * 60 * 1000;

type MonitorDocument = InstanceType<typeof Monitor>;
type CheckDocument = InstanceType<typeof CheckResult>;

export interface MonitorInput {
  name: string;
  url: string;
  intervalMinutes: MonitorDocument['intervalMinutes'];
  isActive?: boolean;
}

export interface PaginationInput {
  page?: number;
  limit?: number;
}

interface MonitorStats {
  uptimePercentage24h: number | null;
  avgResponseTimeMs24h: number | null;
}

interface CheckSummary {
  _id: Types.ObjectId;
  totalChecks: number;
  upChecks: number;
  sumResponseTimeMs: number;
}

const EMPTY_STATS: MonitorStats = {
  uptimePercentage24h: null,
  avgResponseTimeMs24h: null,
};

async function getStatsByMonitor(monitorIds: Types.ObjectId[]) {
  if (!monitorIds.length) {
    return new Map<string, MonitorStats>();
  }

  const summaries = await CheckResult.aggregate<CheckSummary>([
    { $match: { monitor: { $in: monitorIds }, checkedAt: { $gte: new Date(Date.now() - DAY_MS) } } },
    {
      $group: {
        _id: '$monitor',
        totalChecks: { $sum: 1 },
        upChecks: { $sum: { $cond: [{ $eq: ['$status', 'up'] }, 1, 0] } },
        sumResponseTimeMs: { $sum: '$responseTimeMs' },
      },
    },
  ]);

  return new Map<string, MonitorStats>(
    summaries.map(({ _id, totalChecks, upChecks, sumResponseTimeMs }) => [
      _id.toString(),
      {
        uptimePercentage24h: Number(((upChecks / totalChecks) * 100).toFixed(2)),
        avgResponseTimeMs24h: Math.round(sumResponseTimeMs / totalChecks),
      },
    ])
  );
}

function toMonitorDto(monitor: MonitorDocument, stats: MonitorStats = EMPTY_STATS) {
  return {
    id: monitor._id.toString(),
    name: monitor.name,
    url: monitor.url,
    intervalMinutes: monitor.intervalMinutes,
    isActive: monitor.isActive,
    lastStatus: monitor.lastStatus,
    lastCheckedAt: monitor.lastCheckedAt ?? null,
    ...stats,
    createdAt: monitor.createdAt,
    updatedAt: monitor.updatedAt,
  };
}

function toCheckDto(check: CheckDocument) {
  return {
    id: check._id.toString(),
    monitor: check.monitor.toString(),
    status: check.status,
    statusCode: check.statusCode ?? null,
    responseTimeMs: check.responseTimeMs,
    errorMessage: check.errorMessage ?? null,
    checkedAt: check.checkedAt,
  };
}

async function withStats(monitor: MonitorDocument) {
  const stats = await getStatsByMonitor([monitor._id]);
  return toMonitorDto(monitor, stats.get(monitor._id.toString()));
}

function requireMonitor(monitor: MonitorDocument | null): MonitorDocument {
  if (!monitor) {
    throw new ApiError(404, 'Monitor not found');
  }
  return monitor;
}

async function findOwnedMonitor(userId: string, monitorId: string) {
  return requireMonitor(await Monitor.findOne({ _id: monitorId, user: userId }));
}

export async function listMonitors(userId: string) {
  const monitors = await Monitor.find({ user: userId }).sort({ createdAt: -1, _id: -1 });
  const stats = await getStatsByMonitor(monitors.map((monitor) => monitor._id));
  return monitors.map((monitor) => toMonitorDto(monitor, stats.get(monitor._id.toString())));
}

export async function getMonitorById(userId: string, monitorId: string) {
  return withStats(await findOwnedMonitor(userId, monitorId));
}

export async function createMonitor(
  userId: string,
  { name, url, intervalMinutes, isActive }: MonitorInput
) {
  const target = url.trim();
  await validateMonitorUrl(target);
  const monitor = await Monitor.create({
    user: userId,
    name,
    url: target,
    intervalMinutes,
    isActive,
  });
  let initialCheck: Awaited<ReturnType<typeof checkMonitor>>;
  try {
    initialCheck = await checkMonitor(monitor);
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 404) {
      throw error;
    }
    // A failed check write should not turn a completed create into a retryable error.
    logger.error('Initial monitor check could not be saved');
    return toMonitorDto(monitor);
  }
  return toMonitorDto(initialCheck.monitor, {
    uptimePercentage24h: initialCheck.checkResult.status === 'up' ? 100 : 0,
    avgResponseTimeMs24h: initialCheck.checkResult.responseTimeMs,
  });
}

async function validateMonitorUrl(url: string): Promise<void> {
  try {
    await validateUrlForSsrf(url);
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 400) {
      throw new ApiError(400, 'Validation failed', [{ field: 'url', message: error.message }]);
    }
    throw error;
  }
}

export async function updateMonitor(
  userId: string,
  monitorId: string,
  { name, url, intervalMinutes, isActive }: Partial<MonitorInput>
) {
  const target = url?.trim();
  if ([name, target, intervalMinutes, isActive].every((value) => value === undefined)) {
    throw new ApiError(400, 'Validation failed', [
      { field: 'body', message: 'Provide at least one monitor field' },
    ]);
  }

  if (target !== undefined) {
    await findOwnedMonitor(userId, monitorId);
    await validateMonitorUrl(target);
  }

  const monitor = requireMonitor(
    await Monitor.findOneAndUpdate(
      { _id: monitorId, user: userId },
      { $set: { name, url: target, intervalMinutes, isActive } },
      { new: true, runValidators: true }
    )
  );
  return withStats(monitor);
}

export async function deleteMonitor(userId: string, monitorId: string) {
  const monitor = requireMonitor(await Monitor.findOneAndDelete({ _id: monitorId, user: userId }));
  await CheckResult.deleteMany({ monitor: monitor._id });
  return monitor._id.toString();
}

export async function getMonitorChecks(
  userId: string,
  monitorId: string,
  { page = 1, limit = 20 }: PaginationInput = {}
) {
  const monitor = await findOwnedMonitor(userId, monitorId);
  const filter = { monitor: monitor._id };
  const total = await CheckResult.countDocuments(filter);
  const totalPages = Math.ceil(total / limit);
  const items =
    page <= totalPages
      ? await CheckResult.find(filter)
          .sort({ checkedAt: -1, _id: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
      : [];

  return { items: items.map(toCheckDto), pagination: { page, limit, total, totalPages } };
}

export async function checkNow(userId: string, monitorId: string) {
  const target = await findOwnedMonitor(userId, monitorId);
  const { checkResult, monitor } = await checkMonitor(target);
  return { checkResult: toCheckDto(checkResult), monitor: await withStats(monitor) };
}
