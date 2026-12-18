import { useState } from 'react';
import { RiAddLine } from '@remixicon/react';
import { Button } from '@/components/base/buttons/button';
import { Spinner } from '@/components/base/spinner/spinner';
import { ApiError } from '../api/axiosClient';
import type { Monitor, MonitorInput } from '../api/monitorApi';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { MonitorCard } from '../components/MonitorCard';
import { MonitorFormModal } from '../components/MonitorFormModal';
import { useMonitors } from '../hooks/useMonitors';

export function DashboardPage() {
  const { monitors, loading, error, refetch, createMonitor, updateMonitor, deleteMonitor } = useMonitors();
  const [editor, setEditor] = useState<{ monitor?: Monitor } | null>(null);
  const [deleting, setDeleting] = useState<Monitor | null>(null);
  const [toggling, setToggling] = useState<Set<string>>(new Set());
  const [actionError, setActionError] = useState('');

  async function toggle(monitor: Monitor) {
    setActionError('');
    setToggling((current) => new Set([...current, monitor.id]));
    try {
      await updateMonitor(monitor.id, { isActive: !monitor.isActive });
    } catch (failure) {
      setActionError(failure instanceof ApiError ? failure.message : 'Unable to update schedule');
    } finally {
      setToggling((current) => {
        const next = new Set(current);
        next.delete(monitor.id);
        return next;
      });
    }
  }

  async function save(input: MonitorInput) {
    if (editor?.monitor) {
      await updateMonitor(editor.monitor.id, input);
    } else {
      await createMonitor(input);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-5 py-8 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-title-2-medium">Monitors</h1>
        {!loading && !error && monitors.length > 0 && (
          <Button leadingIcon={RiAddLine} onClick={() => setEditor({})}>Add Monitor</Button>
        )}
      </div>
      {loading ? (
        <div className="flex justify-center py-12"><Spinner aria-label="Loading monitors" /></div>
      ) : error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-error-default p-4">
          <p className="text-body-regular text-text-error-primary">{error}</p>
          <Button variant="secondary" onClick={() => void refetch()}>Retry</Button>
        </div>
      ) : (
        <>
          {actionError && <p role="alert" className="text-body-regular text-text-error-primary">{actionError}</p>}
          {monitors.length === 0 ? (
            <EmptyState onAdd={() => setEditor({})} />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {monitors.map((monitor) => (
                <MonitorCard
                  key={monitor.id}
                  monitor={monitor}
                  toggling={toggling.has(monitor.id)}
                  onToggle={() => void toggle(monitor)}
                  onEdit={() => setEditor({ monitor })}
                  onDelete={() => setDeleting(monitor)}
                />
              ))}
            </div>
          )}
        </>
      )}
      {editor && <MonitorFormModal monitor={editor.monitor} onSave={save} onClose={() => setEditor(null)} />}
      {deleting && (
        <ConfirmDialog
          name={deleting.name}
          onConfirm={() => deleteMonitor(deleting.id)}
          onClose={() => setDeleting(null)}
        />
      )}
    </main>
  );
}
