import { performance } from 'node:perf_hooks';
import axios from 'axios';
import { env } from '../config/env';
import { CheckResult } from '../models/CheckResult';
import { Monitor } from '../models/Monitor';
import { ApiError } from '../utils/ApiError';
import { UNRESOLVED_HOSTNAME_MESSAGE, validateUrlForSsrf } from '../utils/ssrfGuard';

type MonitorTarget = Pick<InstanceType<typeof Monitor>, '_id' | 'user' | 'url'>;

interface PingResult {
  status: 'up' | 'down';
  statusCode: number | null;
  responseTimeMs: number;
  errorMessage: string | null;
}

function networkErrorMessage(error: unknown): string {
  const code = error instanceof Error && 'code' in error ? error.code : undefined;

  if (code === 'ECONNABORTED' || code === 'ETIMEDOUT') {
    return `Request timed out after ${env.pingTimeoutMs}ms`;
  }
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') {
    return 'Hostname could not be resolved during the request';
  }
  if (code === 'ECONNREFUSED') {
    return 'Connection refused';
  }
  return 'Network request failed';
}

async function ping(url: string): Promise<PingResult> {
  try {
    await validateUrlForSsrf(url);
  } catch (error) {
    if (!(error instanceof ApiError)) {
      throw error;
    }
    return {
      status: 'down',
      statusCode: null,
      responseTimeMs: 0,
      errorMessage:
        error.message === UNRESOLVED_HOSTNAME_MESSAGE
          ? 'Hostname could not be resolved'
          : `SSRF validation failed: ${error.message}`,
    };
  }

  const startedAt = performance.now();
  try {
    const { status: statusCode } = await axios.get(url, {
      timeout: env.pingTimeoutMs,
      maxRedirects: 0,
      validateStatus: () => true,
    });
    const isUp = statusCode >= 200 && statusCode < 400;
    return {
      status: isUp ? 'up' : 'down',
      statusCode,
      responseTimeMs: Math.round(performance.now() - startedAt),
      errorMessage: isUp ? null : `HTTP ${statusCode}`,
    };
  } catch (error) {
    return {
      status: 'down',
      statusCode: null,
      responseTimeMs: Math.round(performance.now() - startedAt),
      errorMessage: networkErrorMessage(error),
    };
  }
}

async function runCheck(target: MonitorTarget) {
  const result = await ping(target.url);
  const checkedAt = new Date();
  const checkResult = await CheckResult.create({ monitor: target._id, ...result, checkedAt });
  const ownerFilter = { _id: target._id, user: target.user };

  // A delayed write must not overwrite a newer check or a change to the target URL.
  const updated = await Monitor.findOneAndUpdate(
    {
      ...ownerFilter,
      url: target.url,
      $or: [{ lastCheckedAt: null }, { lastCheckedAt: { $lte: checkedAt } }],
    },
    { $set: { lastStatus: result.status, lastCheckedAt: checkedAt } },
    { new: true }
  );
  const monitor = updated ?? (await Monitor.findOne(ownerFilter));

  if (!monitor) {
    // A concurrent deletion may have finished its cascade before this check was saved.
    await CheckResult.deleteOne({ _id: checkResult._id });
    throw new ApiError(404, 'Monitor not found');
  }

  return { checkResult, monitor };
}

const checksInProgress = new Map<string, ReturnType<typeof runCheck>>();

export function checkMonitor(target: MonitorTarget) {
  const key = `${target._id}:${target.url}`;
  const running = checksInProgress.get(key);
  if (running) {
    return running;
  }

  const check = runCheck(target).finally(() => checksInProgress.delete(key));
  checksInProgress.set(key, check);
  return check;
}
