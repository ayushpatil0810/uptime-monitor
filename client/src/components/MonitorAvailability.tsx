import { useMemo } from 'react';
import {
  StatusBar, StatusBarLegend, StatusBarPlot, StatusBarTooltip,
  type StatusBarStatus,
} from '@/vendor/beui/components/charts/status-bar';
import type { MonitorActivity } from '../api/monitorApi';

const statuses: StatusBarStatus[] = [
  { id: 'up', label: 'Up', color: 'var(--color-status-lime-text)' },
  { id: 'down', label: 'Failed checks', color: 'var(--color-status-rose-text)' },
  { id: 'unknown', label: 'No checks', color: 'var(--color-background-tertiary-default)' },
];

const clock = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit', minute: '2-digit', timeZone: 'UTC',
});

function buildTimeline(activity: MonitorActivity, compact: boolean) {
  const buckets = new Map(activity.buckets.map((bucket) => [bucket.index, bucket]));
  const groupSize = compact ? 2 : 1;
  const periodMs = activity.bucketMinutes * groupSize * 60_000;
  const startAt = Date.parse(activity.startAt);

  return Array.from({ length: (24 * 60) / (activity.bucketMinutes * groupSize) }, (_, index) => {
    const start = startAt + index * periodMs;
    const first = buckets.get(index * groupSize);
    const second = compact ? buckets.get(index * groupSize + 1) : undefined;
    const checks = (first?.checks ?? 0) + (second?.checks ?? 0);
    const failures = (first?.failures ?? 0) + (second?.failures ?? 0);
    const sample = (second?.failures ? second : first?.failures ? first : second ?? first)?.sample;
    const http = sample?.statusCode != null ? `HTTP ${sample.statusCode}` : '';
    const detail = checks
      ? [
          `${checks - failures} successful · ${failures} failed`,
          sample && `${clock.format(new Date(sample.checkedAt))} UTC`,
          sample?.errorMessage === http ? '' : http,
          sample?.errorMessage,
        ].filter(Boolean).join(' · ')
      : 'No checks in this period';

    return {
      id: String(index),
      label: `${clock.format(start)}–${clock.format(start + periodMs)} UTC`,
      status: failures ? 'down' : checks ? 'up' : 'unknown',
      description: detail,
    };
  });
}

export function MonitorAvailability({
  activity,
  compact = false,
  label = 'Availability over the last 24 hours',
}: {
  activity: MonitorActivity;
  compact?: boolean;
  label?: string;
}) {
  const timeline = useMemo(() => buildTimeline(activity, compact), [activity, compact]);

  return (
    <div className="min-w-0">
      {compact && <p className="text-caption-1-medium text-text-secondary">Availability · 24h</p>}
      <StatusBar data={timeline} statuses={statuses} label={label}>
        <StatusBarPlot
          className={compact ? '[&>div:first-child]:h-7' : undefined}
          barClassName={compact ? 'h-2.5' : 'h-5'}
          showLabels={!compact}
        />
        <StatusBarTooltip className="whitespace-normal break-words" />
        {!compact && <StatusBarLegend />}
      </StatusBar>
    </div>
  );
}
