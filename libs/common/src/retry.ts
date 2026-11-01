import { Logger } from './logger';

export interface WithRetryParams {
  label: string;
  attempts: number;
  delayMs: number;
  logger: Logger;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function withRetry<T>(fn: () => Promise<T>, params: WithRetryParams): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt >= params.attempts) throw err;
      params.logger.warn({ err, attempt }, `${params.label} failed, retry in ${params.delayMs} ms`);
      await sleep(params.delayMs);
    }
  }
}

export interface RetryWithBackoffParams {
  label: string;
  attempts: number;
  baseDelayMs: number;
  logger: Logger;
  isRetryable: (err: unknown) => boolean;
}

export async function retryWithBackoff<T>(fn: () => Promise<T>, params: RetryWithBackoffParams): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt >= params.attempts || !params.isRetryable(err)) throw err;
      const delay = params.baseDelayMs * 2 ** (attempt - 1);
      const jitter = Math.random() * delay * 0.5;
      params.logger.warn({ err, attempt, delayMs: Math.round(delay + jitter) }, `${params.label} failed, retrying`);
      await sleep(delay + jitter);
    }
  }
}
