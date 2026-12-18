import { Button } from '@/components/base/buttons/button';
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from '@/components/base/table/table';
import type { CheckResult, Pagination } from '../api/monitorApi';
import { checkDateTime } from './MonitorCard';
import { StatusBadge } from './StatusBadge';

interface CheckHistoryTableProps {
  checks: CheckResult[];
  pagination: Pagination;
  busy: boolean;
  onPageChange: (page: number) => void;
}

export function CheckHistoryTable({ checks, pagination, busy, onPageChange }: CheckHistoryTableProps) {
  const { page, totalPages } = pagination;
  if (!checks.length) {
    return (
      <p className="rounded-xl bg-background-secondary-default p-4 text-body-regular text-text-secondary">
        No checks recorded yet. Click &ldquo;Check now&rdquo; or wait for the next scheduled run.
      </p>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Table aria-label="Check history" aria-busy={busy} containerClassName="overflow-x-auto">
        <TableHeader>
          <TableColumn id="timestamp" isRowHeader>Timestamp</TableColumn>
          <TableColumn id="status">Status</TableColumn>
          <TableColumn id="code">HTTP code</TableColumn>
          <TableColumn id="response">Response time</TableColumn>
          <TableColumn id="error">Error message</TableColumn>
        </TableHeader>
        <TableBody items={checks}>
          {(check) => (
            <TableRow id={check.id}>
              <TableCell className="whitespace-nowrap">
                <time dateTime={check.checkedAt}>{checkDateTime.format(new Date(check.checkedAt))}</time>
              </TableCell>
              <TableCell><StatusBadge status={check.status} /></TableCell>
              <TableCell className="tabular-nums">{check.statusCode ?? '—'}</TableCell>
              <TableCell className="whitespace-nowrap tabular-nums">{check.responseTimeMs} ms</TableCell>
              <TableCell className="min-w-32 break-words">{check.errorMessage ?? '—'}</TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      {totalPages > 1 && (
        <nav aria-label="Check history pagination" className="flex flex-wrap items-center justify-between gap-3">
          <p aria-live="polite" className="text-body-regular text-text-secondary">Page {page} of {totalPages}</p>
          <div className="flex gap-2">
            <Button variant="secondary" disabled={busy || page <= 1} onClick={() => onPageChange(page - 1)}>Previous</Button>
            <Button variant="secondary" disabled={busy || page >= totalPages} onClick={() => onPageChange(page + 1)}>Next</Button>
          </div>
        </nav>
      )}
    </div>
  );
}
