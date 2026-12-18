import axios from 'axios';
import request from 'supertest';
import { app } from '../src/app';
import { reset } from '../src/middleware/rateLimitMiddleware';
import { CheckResult } from '../src/models/CheckResult';
import { Monitor } from '../src/models/Monitor';

const input = { name: 'Public API', url: 'https://1.1.1.1/', intervalMinutes: 5 };
const endpoint = '/api/monitors';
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
  reset();
  ownerToken = await register('owner@example.com');
});

test('rejects unauthenticated monitor requests', async () => {
  await request(app).get(endpoint).expect(401);
});

test('creates a pending monitor with null metrics', async () => {
  const monitor = await addMonitor();
  expect(monitor).toMatchObject({
    ...input,
    isActive: true,
    lastStatus: 'pending',
    lastCheckedAt: null,
    uptimePercentage24h: null,
    avgResponseTimeMs24h: null,
  });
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
  const older = new Date(Date.now() - 25 * 60 * 60 * 1000);
  await CheckResult.create([
    { monitor: monitor.id, status: 'up', responseTimeMs: 100 },
    { monitor: monitor.id, status: 'up', responseTimeMs: 150 },
    { monitor: monitor.id, status: 'down', responseTimeMs: 101 },
    { monitor: monitor.id, status: 'down', responseTimeMs: 5000, checkedAt: older },
  ]);
  const owner = await request(app).get(endpoint).auth(ownerToken, { type: 'bearer' }).expect(200);
  const other = await request(app).get(endpoint).auth(otherToken, { type: 'bearer' }).expect(200);
  expect(owner.body.data.monitors).toEqual([
    expect.objectContaining({ id: monitor.id, uptimePercentage24h: 66.67, avgResponseTimeMs24h: 117 }),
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
  expect((await Monitor.findById(monitor.id).orFail()).lastCheckedAt?.toISOString())
    .toBe(body.data.checkResult.checkedAt);
});
