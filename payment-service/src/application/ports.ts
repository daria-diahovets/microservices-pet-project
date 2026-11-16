import { EventEnvelope, OutboxMessage } from '@pet/common';
import { PaymentRepository, WebhookEventRepository } from '../domain/repositories';

export type PspSessionStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED' | 'REFUNDED' | 'NOT_FOUND';

export class PspTemporaryError extends Error {}
export class PspPermanentError extends Error {}

export interface PaymentProvider {
  readonly name: string;
  createSession(params: { paymentId: string; amount: number; currency: string }): Promise<{ sessionId: string }>;
  getSessionStatus(sessionId: string): Promise<PspSessionStatus>;
  cancelSession(sessionId: string): Promise<void>;
  refund(sessionId: string): Promise<void>;
}

export interface RetryScheduler {
  readonly maxRetries: number;
  schedule(envelope: EventEnvelope, retryNumber: number): Promise<void>;
}

export interface DeadLetterQueue {
  send(envelope: EventEnvelope, error: unknown, attempts: number): Promise<void>;
  replay(): Promise<number>;
}

export interface OutboxWriter {
  add(message: OutboxMessage): Promise<void>;
}

export interface Repositories {
  payments: PaymentRepository;
  webhookEvents: WebhookEventRepository;
  outbox: OutboxWriter;
}

export interface UnitOfWork {
  run<T>(work: (repos: Repositories) => Promise<T>): Promise<T>;
  runOnce(messageId: string, messageType: string, work: (repos: Repositories) => Promise<void>): Promise<boolean>;
}
