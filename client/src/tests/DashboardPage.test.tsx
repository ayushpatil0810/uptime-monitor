import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, test, vi } from 'vitest';
import * as monitorApi from '../api/monitorApi';
import { DashboardPage } from '../pages/DashboardPage';

vi.mock('../api/monitorApi');

function renderDashboard() {
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <DashboardPage />
    </MemoryRouter>
  );
}

test('offers to add a monitor when the list is empty', async () => {
  vi.mocked(monitorApi.getMonitors).mockResolvedValue([]);
  renderDashboard();
  expect(await screen.findByRole('heading', { name: 'No monitors yet' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Add Monitor' })).toBeVisible();
});

test('renders status and 24-hour metrics for a monitor', async () => {
  const timestamp = '2026-12-18T10:00:00Z';
  vi.mocked(monitorApi.getMonitors).mockResolvedValue([{
    id: '65f200000000000000000001', name: 'Public API', url: 'https://example.com',
    intervalMinutes: 5, isActive: true, lastStatus: 'up', lastCheckedAt: timestamp,
    uptimePercentage24h: 99.65, avgResponseTimeMs24h: 142, createdAt: timestamp, updatedAt: timestamp,
  }]);
  renderDashboard();
  expect(await screen.findByRole('heading', { name: 'Public API' })).toBeVisible();
  expect(screen.getByText('Up', { exact: true })).toBeVisible();
  expect(screen.getByText('99.65%')).toBeVisible();
  expect(screen.getByText('142 ms')).toBeVisible();
});
