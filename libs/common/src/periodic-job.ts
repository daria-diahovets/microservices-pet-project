import { Logger } from './logger';

export interface PeriodicJob {
  stop(): void;
}

export function startPeriodicJob(name: string, intervalMs: number, fn: () => Promise<void>, logger: Logger): PeriodicJob {
  let stopped = false;
  let timer: NodeJS.Timeout | null = null;

  const tick = async () => {
    try {
      await fn();
    } catch (err) {
      logger.error({ err, job: name }, 'Periodic job failed');
    }
    if (!stopped) timer = setTimeout(tick, intervalMs);
  };
  timer = setTimeout(tick, intervalMs);

  return {
    stop() {
      stopped = true;
      if (timer) clearTimeout(timer);
    },
  };
}
