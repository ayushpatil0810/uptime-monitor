import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { expect, test, vi } from 'vitest';
import * as monitorApi from '../api/monitorApi';
import { MonitorDetailPage } from '../pages/MonitorDetailPage';

vi.mock('../api/monitorApi');

const id = '65f200000000000000000001';
const timestamp = '2026-12-18T10:00:00Z';
const monitor: monitorApi.Monitor = {
  id, name: 'Public API', url: 'https://example.com', intervalMinutes: 5, isActive: true,
  lastStatus: 'up', lastCheckedAt: timestamp, uptimePercentage24h: 100, avgResponseTimeMs24h: 140,
  createdAt: timestamp, updatedAt: timestamp,
};
const oldCheck: monitorApi.CheckResult = {
  id: 'older-check', monitor: id, status: 'up', statusCode: 200,
  responseTimeMs: 140, errorMessage: null, checkedAt: timestamp,
};
const newCheck: monitorApi.CheckResult = {
  ...oldCheck, id: 'newer-check', status: 'down', statusCode: 503,
  errorMessage: 'HTTP 503', checkedAt: '2026-12-18T10:05:00Z',
};

function renderDetail() {
  vi.mocked(monitorApi.getMonitorById).mockResolvedValue(monitor);
  vi.mocked(monitorApi.getMonitorChecks).mockResolvedValue({
    items: [oldCheck], pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
  });
  render(
    <MemoryRouter initialEntries={[`/monitors/${id}`]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes><Route path="/monitors/:id" element={<MonitorDetailPage />} /></Routes>
    </MemoryRouter>
  );
}

test('shows monitor metadata, metrics, and saved check history', async () => {
  renderDetail();
  expect(await screen.findByRole('heading', { name: 'Public API' })).toBeVisible();
  expect(screen.getByText('https://example.com')).toBeVisible();
  expect(screen.getByText('100.00%')).toBeVisible();
  const table = screen.getByRole('grid', { name: 'Check history' });
  expect(within(table).getByText('200')).toBeVisible();
});

test('checks immediately, refreshes metrics, and shows the new result first', async () => {
  renderDetail();
  await screen.findByRole('heading', { name: 'Public API' });
  vi.mocked(monitorApi.checkMonitorNow).mockResolvedValue({
    checkResult: newCheck, monitor: { ...monitor, lastStatus: 'down', uptimePercentage24h: 50 },
  });
  vi.mocked(monitorApi.getMonitorChecks).mockResolvedValue({
    items: [newCheck, oldCheck], pagination: { page: 1, limit: 20, total: 2, totalPages: 1 },
  });
  await userEvent.click(screen.getByRole('button', { name: 'Check now' }));
  const table = screen.getByRole('grid', { name: 'Check history' });
  expect(await within(table).findByText('HTTP 503')).toBeVisible();
  expect(within(table).getAllByRole('row')[1]).toHaveTextContent('HTTP 503');
  expect(screen.getByText('50.00%')).toBeVisible();
  expect(monitorApi.checkMonitorNow).toHaveBeenCalledWith(id);
});
