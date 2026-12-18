import { useState } from 'react';
import { RiDeleteBinLine, RiPulseLine } from '@remixicon/react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/base/buttons/button';
import { Spinner } from '@/components/base/spinner/spinner';
import { ApiError } from '../api/axiosClient';
import { BackToDashboard } from '../components/BackToDashboard';
import { CheckHistoryTable } from '../components/CheckHistoryTable';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { checkDateTime, MonitorMetrics } from '../components/MonitorCard';
import { MonitorCharts } from '../components/MonitorCharts';
import { MonitorFormModal } from '../components/MonitorFormModal';
import { StatusBadge } from '../components/StatusBadge';
import { useMonitorDetail } from '../hooks/useMonitorDetail';

function MonitorNotFound() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-5 py-8 sm:py-10">
      <BackToDashboard />
      <h1 className="text-title-2-medium">Monitor not found</h1>
    </main>
  );
}

function MonitorDetail({ id }: { id: string }) {
  const detail = useMonitorDetail(id);
  const { monitor, loading, error, checkingNow, loadingHistory, historyError } = detail;
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState('');

  async function checkNow() {
    setActionError('');
    try {
      await detail.triggerCheckNow();
    } catch (failure) {
      setActionError(failure instanceof ApiError ? failure.message : 'Unable to check monitor');
    }
  }

  if (loading) {
    return (
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-5 py-8 sm:py-10">
        <BackToDashboard />
        <div className="flex justify-center py-12"><Spinner aria-label="Loading monitor" /></div>
      </main>
    );
  }
  if (error?.status === 404) return <MonitorNotFound />;
  if (error || !monitor) {
    return (
      <main className="mx-auto flex w-full max-w-6xl flex-col items-start gap-6 px-5 py-8 sm:py-10">
        <BackToDashboard />
        <p role="alert" className="text-body-regular text-text-error-primary">
          {error?.message ?? 'Unable to load monitor'}
        </p>
        <Button variant="secondary" onClick={() => void detail.refetch()}>Retry</Button>
      </main>
    );
  }

  const busy = checkingNow || loadingHistory;
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-5 py-8 sm:py-10">
      <BackToDashboard />
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="break-words text-title-2-medium"><bdi>{monitor.name}</bdi></h1>
            <StatusBadge status={monitor.lastStatus} />
          </div>
          <p dir="ltr" className="break-all text-start text-body-regular text-text-secondary">
            {monitor.url}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button leadingIcon={RiPulseLine} disabled={busy} onClick={() => void checkNow()}>
            {checkingNow ? 'Checking...' : 'Check now'}
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => setEditing(true)}>Edit</Button>
          <Button variant="danger" leadingIcon={RiDeleteBinLine}
            disabled={busy} onClick={() => setDeleting(true)}>Delete</Button>
        </div>
      </header>
      {actionError && <p role="alert" className="text-body-regular text-text-error-primary">{actionError}</p>}
      <section aria-label="Monitor summary" className="grid gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5 sm:grid-cols-2">
        <MonitorMetrics monitor={monitor} />
        <dl className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1">
            <dt className="text-caption-1-medium text-text-secondary">Schedule</dt>
            <dd className="text-body-medium">{monitor.isActive ? `Every ${monitor.intervalMinutes} min` : 'Paused'}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-caption-1-medium text-text-secondary">Last checked</dt>
            <dd className="text-body-medium">
              {monitor.lastCheckedAt ? (
                <time dateTime={monitor.lastCheckedAt}>
                  {checkDateTime.format(new Date(monitor.lastCheckedAt))}
                </time>
              ) : 'Never'}
            </dd>
          </div>
        </dl>
      </section>
      {monitor.activity && <MonitorCharts activity={monitor.activity} />}
      <section className="flex min-w-0 flex-col gap-4">
        <h2 className="text-title-3-semibold">Check history</h2>
        {historyError && (
          <div role="alert" className="flex items-center gap-3">
            <p className="text-body-regular text-text-error-primary">{historyError.message}</p>
            <Button variant="secondary" onClick={() => void detail.setPage(historyError.page)}>
              Retry
            </Button>
          </div>
        )}
        <CheckHistoryTable checks={detail.checks} pagination={detail.pagination} busy={busy}
          onPageChange={(page) => void detail.setPage(page)} />
      </section>
      {editing && <MonitorFormModal monitor={monitor} onSave={detail.updateMonitor} onClose={() => setEditing(false)} />}
      {deleting && (
        <ConfirmDialog name={monitor.name} onClose={() => setDeleting(false)} onConfirm={async () => {
          await detail.deleteMonitor();
          navigate('/', { replace: true });
        }} />
      )}
    </main>
  );
}

export function MonitorDetailPage() {
  const { id } = useParams();
  return id && /^[a-f\d]{24}$/i.test(id) ? <MonitorDetail key={id} id={id} /> : <MonitorNotFound />;
}
