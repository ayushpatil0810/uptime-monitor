import { RiDeleteBinLine } from '@remixicon/react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/base/buttons/button';
import type { Monitor } from '../api/monitorApi';
import { MonitorAvailability } from './MonitorAvailability';
import { StatusBadge } from './StatusBadge';

interface MonitorCardProps {
  monitor: Monitor;
  toggling: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export const checkDateTime = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function MonitorMetrics({ monitor }: { monitor: Monitor }) {
  const { uptimePercentage24h, avgResponseTimeMs24h } = monitor;
  return (
    <dl className="grid grid-cols-2 gap-4">
      <div className="flex flex-col gap-1">
        <dt className="text-caption-1-medium text-text-secondary">Uptime · 24h</dt>
        <dd className="text-title-3-semibold tabular-nums">
          {uptimePercentage24h === null ? '—' : `${uptimePercentage24h.toFixed(2)}%`}
        </dd>
      </div>
      <div className="flex flex-col gap-1">
        <dt className="text-caption-1-medium text-text-secondary">Avg response · 24h</dt>
        <dd className="text-title-3-semibold tabular-nums">
          {avgResponseTimeMs24h === null ? '—' : `${avgResponseTimeMs24h} ms`}
        </dd>
      </div>
    </dl>
  );
}

export function MonitorCard({ monitor, toggling, onToggle, onEdit, onDelete }: MonitorCardProps) {
  const { id, name, url, lastStatus, lastCheckedAt, isActive, intervalMinutes } = monitor;
  return (
    <article className="flex min-w-0 flex-col gap-5 rounded-3xl border border-border-button-default bg-background-primary-default p-5 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="break-words text-headline-medium"><bdi>{name}</bdi></h2>
          <p dir="ltr" className="truncate text-start text-body-regular text-text-secondary" title={url}>
            {url}
          </p>
        </div>
        <StatusBadge status={lastStatus} />
      </div>
      <div className="rounded-xl bg-background-secondary-default p-3">
        <MonitorMetrics monitor={monitor} />
      </div>
      {monitor.activity && (
        <MonitorAvailability
          activity={monitor.activity}
          compact
          label={`${name} availability over the last 24 hours`}
        />
      )}
      <dl className="flex flex-col gap-2 text-body-regular">
        <div className="flex justify-between gap-3">
          <dt className="text-text-secondary">Schedule</dt>
          <dd>{isActive ? `Every ${intervalMinutes} min` : 'Paused'}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-text-secondary">Last checked</dt>
          <dd>{lastCheckedAt ? <time dateTime={lastCheckedAt}>{checkDateTime.format(new Date(lastCheckedAt))}</time> : 'Never'}</dd>
        </div>
      </dl>
      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-separator-border pt-4">
        <Link className="me-auto rounded-sm text-body-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-border-focus-ring" to={`/monitors/${id}`}>
          View
        </Link>
        <Button size="small" variant="secondary" disabled={toggling} onClick={onToggle}>
          {toggling ? 'Saving...' : isActive ? 'Pause' : 'Resume'}
        </Button>
        <Button size="small" variant="ghost" disabled={toggling} onClick={onEdit}>Edit</Button>
        <Button size="small" variant="danger" leadingIcon={RiDeleteBinLine}
          disabled={toggling} onClick={onDelete}>Delete</Button>
      </div>
    </article>
  );
}
