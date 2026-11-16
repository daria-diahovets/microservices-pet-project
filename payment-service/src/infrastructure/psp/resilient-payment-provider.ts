import { CircuitBreaker, CircuitOpenError, CircuitState, Logger } from '@pet/common';
import { PaymentProvider, PspSessionStatus, PspTemporaryError } from '../../application/ports';

export interface ResilienceOptions {
  timeoutMs: number;
  failureThreshold: number;
  openMs: number;
}

export class ResilientPaymentProvider implements PaymentProvider {
  private readonly breaker: CircuitBreaker;

  constructor(
    private readonly inner: PaymentProvider,
    private readonly options: ResilienceOptions,
    logger: Logger,
  ) {
    this.breaker = new CircuitBreaker({
      name: 'psp',
      failureThreshold: options.failureThreshold,
      openMs: options.openMs,
      logger,
      isFailure: (err) => err instanceof PspTemporaryError,
    });
  }

  get name(): string {
    return this.inner.name;
  }

  circuitState(): CircuitState {
    return this.breaker.getState();
  }

  private async call<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await this.breaker.execute(() => withTimeout(fn(), this.options.timeoutMs));
    } catch (err) {
      if (err instanceof CircuitOpenError) throw new PspTemporaryError(err.message);
      throw err;
    }
  }

  createSession(params: { paymentId: string; amount: number; currency: string }): Promise<{ sessionId: string }> {
    return this.call(() => this.inner.createSession(params));
  }

  getSessionStatus(sessionId: string): Promise<PspSessionStatus> {
    return this.call(() => this.inner.getSessionStatus(sessionId));
  }

  cancelSession(sessionId: string): Promise<void> {
    return this.call(() => this.inner.cancelSession(sessionId));
  }

  refund(sessionId: string): Promise<void> {
    return this.call(() => this.inner.refund(sessionId));
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new PspTemporaryError(`PSP timeout after ${ms} ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
