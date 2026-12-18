import { env } from '../config/env';

export const logger = {
  info(...args: unknown[]): void {
    if (env.nodeEnv !== 'test') {
      console.info(...args);
    }
  },
  warn(...args: unknown[]): void {
    if (env.nodeEnv !== 'test') {
      console.warn(...args);
    }
  },
  error(...args: unknown[]): void {
    if (env.nodeEnv !== 'test') {
      console.error(...args);
    }
  },
};
