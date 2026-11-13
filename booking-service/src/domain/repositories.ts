import { Booking } from './booking';

export interface BookingRepository {
  findById(id: string): Promise<Booking | null>;
  create(booking: Booking): Promise<void>;
  update(booking: Booking): Promise<boolean>;
  findManualReview(limit: number): Promise<Booking[]>;
}

export type SagaTimeoutKind = 'HOLD_EXPIRY' | 'PAYMENT_DEADLINE' | 'CONFIRM_TIMEOUT' | 'REFUND_TIMEOUT';

export interface SagaTimeout {
  id: string;
  bookingId: string;
  kind: SagaTimeoutKind;
  dueAt: Date;
  attempts: number;
}

export interface SagaTimeoutRepository {
  schedule(bookingId: string, kind: SagaTimeoutKind, dueAt: Date, attempts?: number): Promise<void>;
  lockNextDue(now: Date): Promise<SagaTimeout | null>;
  markProcessed(id: string): Promise<void>;
}

export interface StoredResponse {
  requestHash: string;
  status: number;
  body: unknown;
}

export interface IdempotencyRepository {
  start(userId: string, endpoint: string, key: string, requestHash: string): Promise<StoredResponse | null>;
  complete(userId: string, endpoint: string, key: string, response: { status: number; body: unknown }): Promise<void>;
}
