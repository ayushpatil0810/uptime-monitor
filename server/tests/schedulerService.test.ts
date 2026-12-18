import { promises as dns, type LookupAddress, type LookupAllOptions } from 'node:dns';
import axios from 'axios';
import { Types } from 'mongoose';
import { CheckResult } from '../src/models/CheckResult';
import { Monitor } from '../src/models/Monitor';
import * as ping from '../src/services/pingService';
import { findDueMonitors, runDueChecks } from '../src/services/schedulerService';

const fixture = {
  user: new Types.ObjectId(),
  name: 'Scheduler fixture',
  url: 'https://monitor.example.test/',
  intervalMinutes: 5,
};
const dnsLookupAll: {
  lookup: (hostname: string, options: LookupAllOptions) => Promise<LookupAddress[]>;
} = dns;

beforeEach(() => {
  jest.spyOn(dnsLookupAll, 'lookup').mockResolvedValue([{ address: '1.1.1.1', family: 4 }]);
  jest.spyOn(axios, 'get').mockResolvedValue({ status: 200 });
});

test('selects never-checked and due monitors, including the interval boundary', async () => {
  const now = new Date();
  const [never, due] = await Monitor.create([
    fixture,
    { ...fixture, lastCheckedAt: new Date(now.getTime() - 5 * 60_000) },
    { ...fixture, lastCheckedAt: new Date(now.getTime() - 4 * 60_000) },
    { ...fixture, isActive: false },
  ]);
  expect((await findDueMonitors(now)).map(({ id }) => id).sort()).toEqual([never.id, due.id].sort());
});

test('finishes other checks when one monitor check rejects unexpectedly', async () => {
  const [first, second] = await Monitor.create([fixture, fixture]);
  const original = ping.checkMonitor;
  const checked = jest.spyOn(ping, 'checkMonitor').mockImplementation((monitor) => {
    if (monitor._id.equals(first._id)) return Promise.reject(new Error('Fixture failure'));
    return original(monitor);
  });

  await expect(runDueChecks()).resolves.toBeUndefined();
  expect(checked).toHaveBeenCalledTimes(2);
  expect(await CheckResult.countDocuments({ monitor: first.id })).toBe(0);
  expect(await CheckResult.countDocuments({ monitor: second.id })).toBe(1);
});

test('shares the active tick when two scheduler runs overlap', async () => {
  await Monitor.create(fixture);
  await Promise.all([runDueChecks(), runDueChecks()]);
  expect(axios.get).toHaveBeenCalledTimes(1);
  expect(await CheckResult.countDocuments()).toBe(1);
});
