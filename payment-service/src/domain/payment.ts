import { randomUUID } from 'crypto';
import { InvalidPaymentTransitionError } from './errors';
import { Money } from './money';

export type PaymentStatus = 'CREATED' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED' | 'REFUNDED';

export interface PaymentProps {
  id: string;
  bookingId: string;
  userId: string;
  amount: Money;
  status: PaymentStatus;
  provider: string;
  providerSessionId: string | null;
  failureReason: string | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export class Payment {
  private constructor(private props: PaymentProps) {}

  static create(bookingId: string, userId: string, amount: Money, provider: string): Payment {
    const now = new Date();
    return new Payment({
      id: randomUUID(),
      bookingId,
      userId,
      amount,
      status: 'CREATED',
      provider,
      providerSessionId: null,
      failureReason: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    });
  }

  static restore(props: PaymentProps): Payment {
    return new Payment(props);
  }

  is(...statuses: PaymentStatus[]): boolean {
    return statuses.includes(this.props.status);
  }

  attachSession(sessionId: string): void {
    if (!this.is('CREATED')) throw new InvalidPaymentTransitionError(this.props.status, 'attach session to');
    this.props.providerSessionId = sessionId;
    this.change('PROCESSING');
  }

  succeed(): boolean {
    if (this.is('SUCCEEDED', 'REFUNDED')) return false;
    this.props.failureReason = null;
    this.change('SUCCEEDED');
    return true;
  }

  fail(reason: string): boolean {
    if (!this.is('CREATED', 'PROCESSING')) return false;
    this.props.failureReason = reason;
    this.change('FAILED');
    return true;
  }

  refund(): boolean {
    if (this.is('REFUNDED')) return false;
    if (!this.is('SUCCEEDED')) throw new InvalidPaymentTransitionError(this.props.status, 'refund');
    this.change('REFUNDED');
    return true;
  }

  incrementVersion(): void {
    this.props.version += 1;
  }

  private change(status: PaymentStatus): void {
    this.props.status = status;
    this.props.updatedAt = new Date();
  }

  get id(): string {
    return this.props.id;
  }
  get bookingId(): string {
    return this.props.bookingId;
  }
  get userId(): string {
    return this.props.userId;
  }
  get amount(): Money {
    return this.props.amount;
  }
  get status(): PaymentStatus {
    return this.props.status;
  }
  get provider(): string {
    return this.props.provider;
  }
  get providerSessionId(): string | null {
    return this.props.providerSessionId;
  }
  get failureReason(): string | null {
    return this.props.failureReason;
  }
  get version(): number {
    return this.props.version;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}
