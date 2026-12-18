import { promises as dns, type LookupAddress, type LookupAllOptions } from 'node:dns';
import axios from 'axios';
import request from 'supertest';
import { app } from '../src/app';
import { reset } from '../src/middleware/rateLimitMiddleware';
import { CheckResult } from '../src/models/CheckResult';
import { Monitor } from '../src/models/Monitor';

const input = { name: 'Public API', url: 'https://1.1.1.1/', intervalMinutes: 5 };
const endpoint = '/api/monitors';
const dnsLookupAll: {
  lookup: (hostname: string, options: LookupAllOptions) => Promise<LookupAddress[]>;
} = dns;
let ownerToken: string;

async function register(email: string): Promise<string> {
  const { body } = await request(app).post('/api/auth/register')
    .send({ name: 'Monitor tester', email, password: 'test-password' }).expect(201);
  return body.data.token;
}

async function addMonitor(token = ownerToken, overrides: Partial<typeof input> = {}) {
  const { body } = await request(app).post(endpoint).auth(token, { type: 'bearer' })
    .send({ ...input, ...overrides }).expect(201);
  return body.data.monitor;
}

beforeEach(async () => {
  jest.spyOn(axios, 'get').mockResolvedValue({ status: 200 });
  reset();
  ownerToken = await register('owner@example.com');
});

test('rejects unauthenticated monitor requests', async () => {
  await request(app).get(endpoint).expect(401);
});

test('checks the monitor on creation and returns the first result in its metrics', async () => {
  const monitor = await addMonitor();
  expect(monitor).toMatchObject({
    ...input,
    isActive: true,
    lastStatus: 'up',
    lastCheckedAt: expect.any(String),
    uptimePercentage24h: 100,
    avgResponseTimeMs24h: expect.any(Number),
    activity: {
      bucketMinutes: 30,
      buckets: [{ index: 47, checks: 1, failures: 0, avgSuccessfulResponseMs: expect.any(Number) }],
    },
  });
  expect(await CheckResult.countDocuments({ monitor: monitor.id })).toBe(1);
});

test('saves a monitor and its first down result when the initial probe returns an HTTP error', async () => {
  jest.mocked(axios.get).mockResolvedValueOnce({ status: 503 });
  const monitor = await addMonitor();
  expect(monitor).toMatchObject({ lastStatus: 'down', uptimePercentage24h: 0 });
  expect(await CheckResult.findOne({ monitor: monitor.id })).toMatchObject({ statusCode: 503 });
});

test.each([
  'https://flux.ayushpatil.in',
  'https://flux.ayushpatil.in/',
  'https://flux.ayushpatil.in/services/',
])('accepts a public subdomain and checks the submitted URL %s', async (url) => {
  jest.spyOn(dnsLookupAll, 'lookup').mockResolvedValue([
    { address: '64:ff9b::401d:1141', family: 6 },
    { address: '64.29.17.65', family: 4 },
  ]);
  const monitor = await addMonitor(ownerToken, { url });
  expect(monitor.url).toBe(url);
  expect(axios.get).toHaveBeenCalledWith(url, expect.objectContaining({ maxRedirects: 0 }));
});

test('saves a monitor with an unresolvable hostname and records it as down', async () => {
  const url = 'https://hehe.ayushpatil.in';
  jest.spyOn(dnsLookupAll, 'lookup').mockRejectedValue(
    Object.assign(new Error('getaddrinfo ENOTFOUND hehe.ayushpatil.in'), { code: 'ENOTFOUND' })
  );
  const monitor = await addMonitor(ownerToken, { url });
  expect(monitor).toMatchObject({ url, lastStatus: 'down', uptimePercentage24h: 0 });
  expect(axios.get).not.toHaveBeenCalled();
  expect(await CheckResult.findOne({ monitor: monitor.id })).toMatchObject({
    status: 'down',
    statusCode: null,
    errorMessage: 'Hostname could not be resolved',
  });
});

test('still rejects a hostname resolving to a private IP on creation', async () => {
  jest.spyOn(dnsLookupAll, 'lookup').mockResolvedValue([{ address: '192.168.1.10', family: 4 }]);
  const { body } = await request(app).post(endpoint).auth(ownerToken, { type: 'bearer' })
    .send({ ...input, url: 'https://internal.example.test' }).expect(400);
  expect(body).toMatchObject({
    success: false,
    errors: [{ field: 'url', message: 'URL must resolve to a public IP address' }],
  });
  expect(await Monitor.countDocuments()).toBe(0);
});

test.each([
  ['intervalMinutes', 7],
  ['url', 'ftp://example.com'],
  ['url', 'http://localhost:5000'],
  ['url', 'http://127.0.0.1'],
])('rejects an invalid or blocked monitor %s value of %s', async (field, value) => {
  const { body } = await request(app).post(endpoint).auth(ownerToken, { type: 'bearer' })
    .send({ ...input, [field]: value }).expect(400);
  expect(body).toMatchObject({
    success: false,
    errors: [{ field, message: expect.any(String) }],
  });
  expect(await Monitor.countDocuments()).toBe(0);
});

test('lists only owned monitors and calculates statistics from the last 24 hours', async () => {
  const otherToken = await register('other@example.com');
  const monitor = await addMonitor();
  const otherMonitor = await addMonitor(otherToken, { name: 'Only visible to other user' });
  await CheckResult.deleteMany({ monitor: monitor.id });
  const older = new Date(Date.now() - 25 * 60 * 60 * 1000);
  await CheckResult.create([
    { monitor: monitor.id, status: 'up', responseTimeMs: 100 },
    { monitor: monitor.id, status: 'up', responseTimeMs: 150 },
    { monitor: monitor.id, status: 'down', statusCode: 503, errorMessage: 'HTTP 503', responseTimeMs: 101 },
    { monitor: monitor.id, status: 'down', responseTimeMs: 5000, checkedAt: older },
  ]);
  const owner = await request(app).get(endpoint).auth(ownerToken, { type: 'bearer' }).expect(200);
  const other = await request(app).get(endpoint).auth(otherToken, { type: 'bearer' }).expect(200);
  expect(owner.body.data.monitors).toEqual([
    expect.objectContaining({
      id: monitor.id,
      uptimePercentage24h: 66.67,
      avgResponseTimeMs24h: 117,
      activity: expect.objectContaining({
        startAt: expect.any(String),
        bucketMinutes: 30,
        buckets: [{
          index: 47,
          checks: 3,
          failures: 1,
          avgSuccessfulResponseMs: 125,
          sample: { checkedAt: expect.any(String), statusCode: 503, errorMessage: 'HTTP 503' },
        }],
      }),
    }),
  ]);
  expect(other.body.data.monitors).toEqual([expect.objectContaining({ id: otherMonitor.id })]);
});

test('returns 404 for another user’s monitor and 400 for a malformed ID', async () => {
  const otherToken = await register('other@example.com');
  const monitor = await addMonitor();
  await request(app).get(`${endpoint}/${monitor.id}`).auth(otherToken, { type: 'bearer' }).expect(404);
  const { body } = await request(app).get(`${endpoint}/invalid`).auth(ownerToken, { type: 'bearer' }).expect(400);
  expect(body.errors).toEqual([{ field: 'id', message: expect.any(String) }]);
});

test('updates an owned monitor and pauses it', async () => {
  const monitor = await addMonitor();
  const changes = { name: 'Renamed monitor', intervalMinutes: 10, isActive: false };
  const { body } = await request(app).patch(`${endpoint}/${monitor.id}`)
    .auth(ownerToken, { type: 'bearer' }).send(changes).expect(200);
  expect(body.data.monitor).toMatchObject({ id: monitor.id, ...changes });
  expect(await Monitor.findById(monitor.id)).toMatchObject(changes);
});

test('deletes an owned monitor and cascades deletion of its checks', async () => {
  const monitor = await addMonitor();
  const check = await CheckResult.create({ monitor: monitor.id, status: 'up', responseTimeMs: 10 });
  await request(app).delete(`${endpoint}/${monitor.id}`).auth(ownerToken, { type: 'bearer' })
    .expect(200, { success: true, data: { deletedId: monitor.id } });
  expect(await Monitor.findById(monitor.id)).toBeNull();
  expect(await CheckResult.findById(check.id)).toBeNull();
});

test('paginates history newest first with accurate metadata', async () => {
  const monitor = await addMonitor();
  await CheckResult.deleteMany({ monitor: monitor.id });
  const now = Date.now();
  const checks = await CheckResult.create([1, 2, 3].map((offset) => ({
    monitor: monitor.id,
    status: 'up',
    responseTimeMs: 10,
    checkedAt: new Date(now - offset * 1000),
  })));
  const { body } = await request(app).get(`${endpoint}/${monitor.id}/checks?page=1&limit=2`)
    .auth(ownerToken, { type: 'bearer' }).expect(200);
  expect(body.data.items.map((item: { id: string }) => item.id)).toEqual([checks[0].id, checks[1].id]);
  expect(body.data.pagination).toEqual({ page: 1, limit: 2, total: 3, totalPages: 2 });
});

test('records check-now, updates the monitor, and refreshes metrics', async () => {
  jest.spyOn(axios, 'get').mockResolvedValue({ status: 200 });
  const monitor = await addMonitor();
  const { body } = await request(app).post(`${endpoint}/${monitor.id}/check-now`)
    .auth(ownerToken, { type: 'bearer' }).expect(201);
  expect(body.data.checkResult).toMatchObject({ monitor: monitor.id, status: 'up', statusCode: 200 });
  expect(body.data.monitor).toMatchObject({
    lastStatus: 'up',
    lastCheckedAt: body.data.checkResult.checkedAt,
    uptimePercentage24h: 100,
  });
  expect(await CheckResult.findById(body.data.checkResult.id)).not.toBeNull();
  expect(await CheckResult.countDocuments({ monitor: monitor.id })).toBe(2);
  expect((await Monitor.findById(monitor.id).orFail()).lastCheckedAt?.toISOString())
    .toBe(body.data.checkResult.checkedAt);
});
