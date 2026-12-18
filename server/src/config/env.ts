import { config } from 'dotenv';

config({ quiet: true });

const nodeEnv = process.env.NODE_ENV?.trim() || 'development';

function readRequiredSetting(name: 'MONGO_URI' | 'JWT_SECRET'): string {
  const value = process.env[name];

  if (value?.trim()) {
    return value;
  }

  if (nodeEnv === 'test') {
    return '';
  }

  throw new Error(`Missing required environment variable: ${name}`);
}

function readPositiveInteger(name: string, defaultValue: number): number {
  const rawValue = process.env[name]?.trim();
  const value = rawValue ? Number(rawValue) : defaultValue;

  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer`);
  }

  return value;
}

export const env = {
  port: readPositiveInteger('PORT', 5000),
  nodeEnv,
  mongoUri: readRequiredSetting('MONGO_URI'),
  jwtSecret: readRequiredSetting('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN?.trim() || '7d',
  clientOrigin: process.env.CLIENT_ORIGIN?.trim() || 'http://localhost:5173',
  pingTimeoutMs: readPositiveInteger('PING_TIMEOUT_MS', 5000),
  checkRetentionDays: readPositiveInteger('CHECK_RETENTION_DAYS', 30),
  authRateLimitWindowMs: readPositiveInteger('AUTH_RATE_LIMIT_WINDOW_MS', 900000),
  authRateLimitMax: readPositiveInteger('AUTH_RATE_LIMIT_MAX', 20),
};
