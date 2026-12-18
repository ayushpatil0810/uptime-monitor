import type { RequestHandler } from 'express';
import { env } from '../config/env';
import { ApiError } from '../utils/ApiError';

interface RateLimitWindow {
  count: number;
  expiresAt: number;
}

const windows = new Map<string, RateLimitWindow>();
let nextCleanupAt = 0;

function removeExpiredWindows(now: number): void {
  if (now < nextCleanupAt) {
    return;
  }

  for (const [ip, window] of windows) {
    if (window.expiresAt <= now) {
      windows.delete(ip);
    }
  }

  nextCleanupAt = now + env.authRateLimitWindowMs;
}

export const rateLimitMiddleware: RequestHandler = (req, _res, next) => {
  const now = Date.now();
  removeExpiredWindows(now);

  const ip = req.ip ?? req.socket.remoteAddress ?? 'unknown';
  const window = windows.get(ip);
  if (!window || window.expiresAt <= now) {
    windows.set(ip, { count: 1, expiresAt: now + env.authRateLimitWindowMs });
  } else {
    if (window.count >= env.authRateLimitMax) {
      throw new ApiError(429, 'Too many requests, please try again later');
    }
    window.count += 1;
  }

  next();
};

export function reset(): void {
  windows.clear();
  nextCleanupAt = 0;
}
