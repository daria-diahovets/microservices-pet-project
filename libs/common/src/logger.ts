import pino from 'pino';

export type Logger = pino.Logger;

export function createLogger(serviceName: string): Logger {
  return pino({
    name: serviceName,
    level: process.env.LOG_LEVEL ?? 'info',
  });
}
