import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { app } from '../src/app';
import { env } from '../src/config/env';
import { reset } from '../src/middleware/rateLimitMiddleware';
import { User } from '../src/models/User';

const account = { name: 'Asha Patel', email: 'asha@example.com', password: 'test-password' };

function register() {
  return request(app).post('/api/auth/register').send(account);
}

beforeEach(reset);

test('registers a user, stores a bcrypt hash, and returns a JWT and safe user DTO', async () => {
  const { body } = await register().expect(201);
  const user = await User.findOne({ email: account.email }).select('+passwordHash').orFail();
  expect(await bcrypt.compare(account.password, user.passwordHash)).toBe(true);
  expect(user.passwordHash).not.toBe(account.password);
  expect(body).toEqual({
    success: true,
    data: {
      user: { id: user.id, name: account.name, email: account.email, createdAt: user.createdAt.toISOString() },
      token: expect.any(String),
    },
  });
  expect(jwt.verify(body.data.token, env.jwtSecret)).toEqual(
    expect.objectContaining({ id: user.id, email: account.email })
  );
});

test('rejects duplicate email with 409', async () => {
  await register().expect(201);
  await request(app).post('/api/auth/register').send({ ...account, email: account.email.toUpperCase() })
    .expect(409, { success: false, message: 'Email is already registered', errors: [] });
});

test.each([
  ['email', 'malformed'],
  ['password', 'short'],
])('rejects invalid registration %s with a field error', async (field, value) => {
  const { body } = await request(app).post('/api/auth/register')
    .send({ ...account, [field]: value }).expect(400);
  expect(body).toMatchObject({
    success: false,
    errors: [{ field, message: expect.any(String) }],
  });
});

test('logs in with valid credentials and issues a valid JWT', async () => {
  const registration = await register().expect(201);
  const { body } = await request(app).post('/api/auth/login')
    .send({ email: account.email, password: account.password }).expect(200);
  expect(body.data.user).toEqual(registration.body.data.user);
  expect(jwt.verify(body.data.token, env.jwtSecret)).toEqual(
    expect.objectContaining({ id: registration.body.data.user.id })
  );
});

test.each([
  { email: account.email, password: 'incorrect' },
  { email: 'missing@example.com', password: account.password },
])('rejects invalid login credentials', async (credentials) => {
  await register().expect(201);
  await request(app).post('/api/auth/login').send(credentials)
    .expect(401, { success: false, message: 'Invalid email or password', errors: [] });
});

test('returns the authenticated profile from /me', async () => {
  const { body } = await register().expect(201);
  await request(app).get('/api/auth/me').auth(body.data.token, { type: 'bearer' })
    .expect(200, { success: true, data: { user: body.data.user } });
});

test('rejects missing, malformed, and expired tokens on /me', async () => {
  const { body } = await register().expect(201);
  const expired = jwt.sign({ id: body.data.user.id, email: account.email }, env.jwtSecret, {
    expiresIn: -1,
  });
  await request(app).get('/api/auth/me').expect(401);
  await request(app).get('/api/auth/me').auth('malformed', { type: 'bearer' }).expect(401);
  await request(app).get('/api/auth/me').auth(expired, { type: 'bearer' }).expect(401);
});

test('rate limits login requests after the configured maximum', async () => {
  const credentials = { email: 'missing@example.com', password: account.password };
  for (let i = 0; i < env.authRateLimitMax; i++) {
    await request(app).post('/api/auth/login').send(credentials).expect(401);
  }
  const { body } = await request(app).post('/api/auth/login').send(credentials).expect(429);
  expect(body).toMatchObject({ success: false, message: expect.any(String), errors: [] });
});
