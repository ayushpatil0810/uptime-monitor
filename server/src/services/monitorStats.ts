import type { Types } from 'mongoose';
import { CheckResult } from '../models/CheckResult';

const BUCKET_MINUTES = 30;
const BUCKET_MS = BUCKET_MINUTES * 60_000;
const BUCKET_COUNT = 48;

interface CheckSample {
  checkedAt: Date;
  statusCode?: number | null;
  errorMessage?: string | null;
}

interface BucketSummary {
  index: number;
  checks: number;
  successes: number;
  totalMs: number;
  successfulMs: number;
  sample: CheckSample;
}

interface AggregatedBucket extends Omit<BucketSummary, 'index'> {
  _id: { monitor: Types.ObjectId; index: number };
}

function summarize(startAt: Date, buckets: BucketSummary[]) {
  const totals = buckets.reduce(
    (total, bucket) => ({
      checks: total.checks + bucket.checks,
      successes: total.successes + bucket.successes,
      totalMs: total.totalMs + bucket.totalMs,
    }),
    { checks: 0, successes: 0, totalMs: 0 }
  );

  return {
    uptimePercentage24h: totals.checks
      ? Number(((totals.successes / totals.checks) * 100).toFixed(2))
      : null,
    avgResponseTimeMs24h: totals.checks ? Math.round(totals.totalMs / totals.checks) : null,
    activity: {
      startAt,
      bucketMinutes: BUCKET_MINUTES,
      buckets: buckets.map(({ index, checks, successes, successfulMs, sample }) => ({
        index,
        checks,
        failures: checks - successes,
        avgSuccessfulResponseMs: successes ? Math.round(successfulMs / successes) : null,
        sample,
      })),
    },
  };
}

export const emptyMonitorStats = () => summarize(new Date(Date.now() - BUCKET_COUNT * BUCKET_MS), []);

export function summarizeFirstCheck(check: InstanceType<typeof CheckResult>) {
  const succeeded = check.status === 'up';
  const endAt = Math.max(Date.now(), check.checkedAt.getTime() + 1);
  return summarize(new Date(endAt - BUCKET_COUNT * BUCKET_MS), [{
    index: BUCKET_COUNT - 1,
    checks: 1,
    successes: Number(succeeded),
    totalMs: check.responseTimeMs,
    successfulMs: succeeded ? check.responseTimeMs : 0,
    sample: {
      checkedAt: check.checkedAt,
      statusCode: check.statusCode,
      errorMessage: check.errorMessage,
    },
  }]);
}

export async function getStatsByMonitor(monitorIds: Types.ObjectId[]) {
  const stats = new Map<string, ReturnType<typeof summarize>>();
  if (!monitorIds.length) return stats;

  const endAt = new Date();
  const startAt = new Date(endAt.getTime() - BUCKET_COUNT * BUCKET_MS);
  const isUp = { $eq: ['$status', 'up'] };
  const summaries = await CheckResult.aggregate<AggregatedBucket>([
    { $match: { monitor: { $in: monitorIds }, checkedAt: { $gte: startAt, $lte: endAt } } },
    {
      $group: {
        _id: {
          monitor: '$monitor',
          index: {
            $min: [
              BUCKET_COUNT - 1,
              { $floor: { $divide: [{ $subtract: ['$checkedAt', startAt] }, BUCKET_MS] } },
            ],
          },
        },
        checks: { $sum: 1 },
        successes: { $sum: { $cond: [isUp, 1, 0] } },
        totalMs: { $sum: '$responseTimeMs' },
        successfulMs: { $sum: { $cond: [isUp, '$responseTimeMs', 0] } },
        // Prioritize the latest failed check when there is an outage in the bucket.
        sample: {
          $top: {
            sortBy: { status: 1, checkedAt: -1, _id: -1 },
            output: {
              checkedAt: '$checkedAt',
              statusCode: '$statusCode',
              errorMessage: '$errorMessage',
            },
          },
        },
      },
    },
  ]);

  const byMonitor = new Map<string, BucketSummary[]>(monitorIds.map((id) => [id.toString(), []]));
  for (const { _id, ...bucket } of summaries) {
    byMonitor.get(_id.monitor.toString())?.push({ ...bucket, index: _id.index });
  }
  for (const [id, buckets] of byMonitor) stats.set(id, summarize(startAt, buckets));
  return stats;
}
