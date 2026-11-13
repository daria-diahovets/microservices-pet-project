import { randomUUID } from 'crypto';
import { InvalidBookingError, InvalidStatusTransitionError } from './errors';
import { Money } from './money';
import { PassengerName } from './passenger-name';

// Happy path: PENDING -> SEAT_HELD -> PAYMENT_PENDING -> PAID -> CONFIRMED
export type BookingStatus =
  | 'PENDING'
  | 'SEAT_HELD'
  | 'PAYMENT_PENDING'
  | 'PAID'
  | 'CONFIRMED'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'PAYMENT_FAILED'
  | 'REFUNDING'
  | 'REFUNDED'
  | 'MANUAL_REVIEW';

export type FareClass = 'ECONOMY' | 'BUSINESS';

export interface FlightSummary {
  flightId: string;
  flightNumber: string;
  origin: string;
  destination: string;
  departureAt: Date;
}

export interface BookingProps {
  id: string;
  userId: string;
  userEmail: string;
  flight: FlightSummary;
  fareClass: FareClass;
  requestedSeatNo: string | null;
  seatNo: string | null;
  passengerName: PassengerName;
  price: Money | null;
  status: BookingStatus;
  holdExpiresAt: Date | null;
  paymentDeadline: Date | null;
  paymentId: string | null;
  paymentSessionId: string | null;
  failureReason: string | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateBookingInput {
  userId: string;
  userEmail: string;
  flight: FlightSummary;
  fareClass: FareClass;
  requestedSeatNo: string | null;
  passengerName: PassengerName;
}

export type CancelOutcome = 'CANCELLED' | 'REFUND_REQUIRED' | 'NOTHING_TO_DO';

export class Booking {
  private constructor(private props: BookingProps) {}

  static create(input: CreateBookingInput): Booking {
    const now = new Date();
    return new Booking({
      ...input,
      id: randomUUID(),
      seatNo: null,
      price: null,
      status: 'PENDING',
      holdExpiresAt: null,
      paymentDeadline: null,
      paymentId: null,
      paymentSessionId: null,
      failureReason: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    });
  }

  static restore(props: BookingProps): Booking {
    return new Booking(props);
  }

  is(...statuses: BookingStatus[]): boolean {
    return statuses.includes(this.props.status);
  }

  markSeatHeld(seatNo: string, price: Money, holdExpiresAt: Date): void {
    this.transition('SEAT_HELD', ['PENDING'], 'mark seat held');
    this.props.seatNo = seatNo;
    this.props.price = price;
    this.props.holdExpiresAt = holdExpiresAt;
  }

  markHoldFailed(reason: string): void {
    this.transition('CANCELLED', ['PENDING'], 'fail hold');
    this.props.failureReason = reason;
  }

  startPayment(now: Date, paymentWindowSeconds: number, minHoldLeftSeconds: number): void {
    if (!this.is('SEAT_HELD')) throw new InvalidStatusTransitionError(this.props.status, 'start payment for');
    const holdLeftMs = this.props.holdExpiresAt!.getTime() - now.getTime();
    if (holdLeftMs < minHoldLeftSeconds * 1000) {
      throw new InvalidBookingError('Seat hold is about to expire, create a new booking');
    }
    this.transition('PAYMENT_PENDING', ['SEAT_HELD'], 'start payment for');
    this.props.paymentDeadline = new Date(now.getTime() + paymentWindowSeconds * 1000);
  }

  attachPayment(paymentId: string, sessionId: string): void {
    this.props.paymentId = paymentId;
    this.props.paymentSessionId = sessionId;
    this.touch();
  }

  extendHold(holdExpiresAt: Date): void {
    this.props.holdExpiresAt = holdExpiresAt;
    this.touch();
  }

  markPaid(): void {
    this.transition('PAID', ['PAYMENT_PENDING', 'MANUAL_REVIEW'], 'mark paid');
  }

  markPaidLate(): void {
    this.transition('PAID', ['EXPIRED', 'PAYMENT_FAILED'], 'accept late payment for');
    this.props.failureReason = 'LATE_PAYMENT';
  }

  markConfirmed(): void {
    if (this.is('MANUAL_REVIEW')) this.props.failureReason = null;
    this.transition('CONFIRMED', ['PAID', 'MANUAL_REVIEW'], 'confirm');
  }

  markPaymentFailed(reason: string): void {
    this.transition('PAYMENT_FAILED', ['PAYMENT_PENDING', 'MANUAL_REVIEW'], 'fail payment for');
    this.props.failureReason = reason;
  }

  markManualReview(reason: string): void {
    this.transition('MANUAL_REVIEW', ['PAYMENT_PENDING', 'PAID', 'REFUNDING'], 'send to manual review');
    this.props.failureReason = reason;
  }

  expire(reason: string): void {
    this.transition('EXPIRED', ['PENDING', 'SEAT_HELD', 'PAYMENT_PENDING'], 'expire');
    this.props.failureReason = reason;
  }

  startRefund(reason: string): void {
    this.transition('REFUNDING', ['PAID', 'CONFIRMED', 'EXPIRED', 'CANCELLED', 'PAYMENT_FAILED', 'MANUAL_REVIEW'], 'refund');
    this.props.failureReason = reason;
  }

  markRefunded(): void {
    this.transition('REFUNDED', ['REFUNDING', 'MANUAL_REVIEW'], 'mark refunded');
  }

  cancelByUser(): CancelOutcome {
    if (this.is('CANCELLED', 'EXPIRED', 'PAYMENT_FAILED', 'REFUNDED')) return 'NOTHING_TO_DO';
    if (this.is('PENDING', 'SEAT_HELD')) {
      this.transition('CANCELLED', ['PENDING', 'SEAT_HELD'], 'cancel');
      this.props.failureReason = 'CANCELLED_BY_USER';
      return 'CANCELLED';
    }
    if (this.is('CONFIRMED')) {
      this.startRefund('CANCELLED_BY_USER');
      return 'REFUND_REQUIRED';
    }
    throw new InvalidStatusTransitionError(this.props.status, 'cancel');
  }

  incrementVersion(): void {
    this.props.version += 1;
  }

  private transition(to: BookingStatus, allowedFrom: BookingStatus[], action: string): void {
    if (!allowedFrom.includes(this.props.status)) {
      throw new InvalidStatusTransitionError(this.props.status, action);
    }
    this.props.status = to;
    this.touch();
  }

  private touch(): void {
    this.props.updatedAt = new Date();
  }

  get id(): string {
    return this.props.id;
  }
  get userId(): string {
    return this.props.userId;
  }
  get userEmail(): string {
    return this.props.userEmail;
  }
  get flight(): FlightSummary {
    return this.props.flight;
  }
  get fareClass(): FareClass {
    return this.props.fareClass;
  }
  get requestedSeatNo(): string | null {
    return this.props.requestedSeatNo;
  }
  get seatNo(): string | null {
    return this.props.seatNo;
  }
  get passengerName(): PassengerName {
    return this.props.passengerName;
  }
  get price(): Money | null {
    return this.props.price;
  }
  get status(): BookingStatus {
    return this.props.status;
  }
  get holdExpiresAt(): Date | null {
    return this.props.holdExpiresAt;
  }
  get paymentDeadline(): Date | null {
    return this.props.paymentDeadline;
  }
  get paymentId(): string | null {
    return this.props.paymentId;
  }
  get paymentSessionId(): string | null {
    return this.props.paymentSessionId;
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

export function assertFareClassAvailable(fareClass: FareClass, available: string[]): void {
  if (!available.includes(fareClass)) throw new InvalidBookingError(`Flight has no ${fareClass} cabin`);
}
