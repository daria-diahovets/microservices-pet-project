import { Payment } from './payment';

export interface PaymentRepository {
  findById(id: string): Promise<Payment | null>;
  findByBookingId(bookingId: string): Promise<Payment | null>;
  createOrGet(payment: Payment): Promise<Payment>;
  update(payment: Payment): Promise<boolean>;
  findStuckProcessing(olderThan: Date, limit: number): Promise<Payment[]>;
}

export interface WebhookEventRepository {
  recordIfNew(provider: string, providerEventId: string, payload: unknown): Promise<boolean>;
}
