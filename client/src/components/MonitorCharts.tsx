import { useMemo } from 'react';
import {
  LineChart, LineChartPlot, LineChartTooltip,
} from '@/vendor/beui/components/charts/line-chart';
import type { MonitorActivity } from '../api/monitorApi';
import { MonitorAvailability } from './MonitorAvailability';

const clock = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit', minute: '2-digit', timeZone: 'UTC',
});

function buildResponseTimes(activity: MonitorActivity) {
  const buckets = new Map(activity.buckets.map((bucket) => [bucket.index, bucket]));
  const startAt = Date.parse(activity.startAt);
  const categories = Array.from({ length: (24 * 60) / activity.bucketMinutes }, (_, index) =>
    clock.format(startAt + index * activity.bucketMinutes * 60_000)
  );
  const values = categories.map((_, index) => buckets.get(index)?.avgSuccessfulResponseMs ?? null);
  return { categories, values };
}

export function MonitorCharts({ activity }: { activity: MonitorActivity }) {
  const { categories, values } = useMemo(() => buildResponseTimes(activity), [activity]);

  return (
    <div className="grid min-w-0 gap-4">
      <section className="min-w-0 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
        <h2 className="text-title-3-semibold">Response time</h2>
        <p className="mt-1 text-caption-1-medium text-text-secondary">
          Last 24 hours · {activity.bucketMinutes}-minute averages of successful checks · UTC
        </p>
        {values.some((value) => value !== null) ? (
          <LineChart
            className="mt-4"
            categories={categories}
            series={[{ id: 'response', name: 'Response time', color: 'var(--color-chart-1-active)', values }]}
            label="Response time over the last 24 hours"
            curve="linear"
            formatValue={(value) => `${value} ms`}
            formatTick={(value) => `${value} ms`}
          >
            <LineChartPlot height={200} fadeEdges={false} />
            <LineChartTooltip />
          </LineChart>
        ) : (
          <p className="mt-4 rounded-xl bg-background-secondary-default p-4 text-body-regular text-text-secondary">
            No successful checks in the last 24 hours.
          </p>
        )}
      </section>
      <section className="min-w-0 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
        <h2 className="text-title-3-semibold">Availability</h2>
        <p className="mt-1 text-caption-1-medium text-text-secondary">
          Last 24 hours · A red period contains at least one failed check.
        </p>
        <MonitorAvailability activity={activity} />
      </section>
    </div>
  );
}
