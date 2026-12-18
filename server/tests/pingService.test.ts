import { promises as dns, type LookupAddress, type LookupAllOptions } from 'node:dns';
import axios from 'axios';
import { Types } from 'mongoose';
import { env } from '../src/config/env';
import { CheckResult } from '../src/models/CheckResult';
import { Monitor } from '../src/models/Monitor';
import { checkMonitor } from '../src/services/pingService';

const url = 'https://monitor.example.test/';
const dnsLookupAll: {
  lookup: (hostname: string, options: LookupAllOptions) => Promise<LookupAddress[]>;
} = dns;

function createMonitor() {
  return Monitor.create({ user: new Types.ObjectId(), name: 'Ping fixture', url });
}

beforeEach(() => {
  jest.spyOn(dnsLookupAll, 'lookup').mockResolvedValue([{ address: '1.1.1.1', family: 4 }]);
  jest.spyOn(axios, 'get').mockResolvedValue({ status: 200 });
});

test('records a successful response and updates the monitor and timestamps', async () => {
  const monitor = await createMonitor();
  const result = await checkMonitor(monitor);
  expect(axios.get).toHaveBeenCalledWith(url, expect.objectContaining({
    timeout: env.pingTimeoutMs,
    maxRedirects: 0,
    validateStatus: expect.any(Function),
  }));
  expect(await CheckResult.findById(result.checkResult.id)).toMatchObject({
    monitor: monitor._id,
    status: 'up',
    statusCode: 200,
    errorMessage: null,
    responseTimeMs: expect.any(Number),
  });
  expect(await Monitor.findById(monitor.id)).toMatchObject({
    lastStatus: 'up',
    lastCheckedAt: result.checkResult.checkedAt,
  });
});

test.each([
  { status: 302, expected: 'up', message: null },
  { status: 500, expected: 'down', message: 'HTTP 500' },
  { status: 503, expected: 'down', message: 'HTTP 503' },
])('classifies HTTP $status, treats redirects as responses, and persists the result', async ({
  status, expected, message,
}) => {
  jest.mocked(axios.get).mockResolvedValue({ status });
  const monitor = await createMonitor();
  const { checkResult } = await checkMonitor(monitor);
  expect(await CheckResult.findById(checkResult.id)).toMatchObject({
    status: expected, statusCode: status, errorMessage: message,
  });
  expect(await Monitor.findById(monitor.id)).toMatchObject({ lastStatus: expected });
});

test('records a timeout as down with no HTTP status', async () => {
  jest.mocked(axios.get).mockRejectedValue(new axios.AxiosError('fixture timeout', 'ECONNABORTED'));
  const { checkResult } = await checkMonitor(await createMonitor());
  expect(await CheckResult.findById(checkResult.id)).toMatchObject({
    status: 'down',
    statusCode: null,
    errorMessage: `Request timed out after ${env.pingTimeoutMs}ms`,
  });
});

test.each([
  { address: '192.168.1.10', family: 4 },
  { address: '64:ff9b::c0a8:10a', family: 6 },
])('blocks a hostname resolving to a private address before issuing HTTP', async (address) => {
  jest.mocked(dnsLookupAll.lookup).mockResolvedValue([address]);
  const { checkResult } = await checkMonitor(await createMonitor());
  expect(dns.lookup).toHaveBeenCalledWith('monitor.example.test', { all: true });
  expect(axios.get).not.toHaveBeenCalled();
  expect(await CheckResult.findById(checkResult.id)).toMatchObject({
    status: 'down',
    statusCode: null,
    errorMessage: expect.stringContaining('SSRF validation failed'),
  });
});

test.each(['ENOTFOUND', 'EAI_AGAIN', 'ENODATA'])(
  'records DNS %s failure as down without calling HTTP or labeling it an SSRF error',
  async (code) => {
    jest.mocked(dnsLookupAll.lookup).mockRejectedValue(
      Object.assign(new Error(`getaddrinfo ${code}`), { code })
    );
    const { checkResult } = await checkMonitor(await createMonitor());
    expect(axios.get).not.toHaveBeenCalled();
    expect(await CheckResult.findById(checkResult.id)).toMatchObject({
      status: 'down',
      statusCode: null,
      errorMessage: 'Hostname could not be resolved',
    });
  }
);

test('shares a first probe when another caller checks the same target concurrently', async () => {
  const monitor = await createMonitor();
  await Promise.all([checkMonitor(monitor), checkMonitor(monitor)]);
  expect(axios.get).toHaveBeenCalledTimes(1);
  expect(await CheckResult.countDocuments({ monitor: monitor.id })).toBe(1);
});
