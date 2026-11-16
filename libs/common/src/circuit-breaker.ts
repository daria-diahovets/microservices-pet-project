import { Logger } from './logger';

export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export class CircuitOpenError extends Error {
  constructor(name: string) {
    super(`Circuit ${name} is open`);
  }
}

export interface CircuitBreakerOptions {
  name: string;
  failureThreshold: number;
  openMs: number;
  logger: Logger;
  isFailure?: (err: unknown) => boolean;
}

export class CircuitBreaker {
  private state: CircuitState = 'CLOSED';
  private failures = 0;
  private openedAt = 0;

  constructor(private readonly options: CircuitBreakerOptions) {}

  getState(): CircuitState {
    return this.state;
  }

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === 'OPEN') {
      if (Date.now() - this.openedAt < this.options.openMs) throw new CircuitOpenError(this.options.name);
      this.state = 'HALF_OPEN';
    }

    try {
      const result = await fn();
      if (this.state !== 'CLOSED') this.options.logger.info({ circuit: this.options.name }, 'Circuit closed');
      this.state = 'CLOSED';
      this.failures = 0;
      return result;
    } catch (err) {
      const counts = this.options.isFailure ? this.options.isFailure(err) : true;
      if (counts) {
        this.failures++;
        if (this.state === 'HALF_OPEN' || this.failures >= this.options.failureThreshold) {
          this.state = 'OPEN';
          this.openedAt = Date.now();
          this.options.logger.warn({ circuit: this.options.name, failures: this.failures }, 'Circuit opened');
        }
      }
      throw err;
    }
  }
}
