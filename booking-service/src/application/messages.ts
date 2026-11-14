import { OutboxMessage, Topics } from '@pet/common';
import { Booking, BookingStatus, FareClass } from '../domain/booking';
import { BookingSnapshot, toSnapshot } from './booking-snapshot';

function inventoryCommand(type: string, booking: Booking, payload: object): OutboxMessage {
  return {
    aggregateType: 'FlightSeat',
    aggregateId: booking.flight.flightId,
    eventType: type,
    topic: Topics.InventoryCommands,
    correlationId: booking.id,
    payload: { bookingId: booking.id, flightId: booking.flight.flightId, ...payload },
  };
}

function paymentCommand(type: string, booking: Booking, payload: object): OutboxMessage {
  return {
    aggregateType: 'Payment',
    aggregateId: booking.id,
    eventType: type,
    topic: Topics.PaymentCommands,
    correlationId: booking.id,
    payload: { bookingId: booking.id, ...payload },
  };
}

export const Commands = {
  holdSeat: (b: Booking) => inventoryCommand('HoldSeat', b, { fareClass: b.fareClass, seatNo: b.requestedSeatNo }),
  extendHold: (b: Booking, holdExpiresAt: Date) =>
    inventoryCommand('ExtendHold', b, { seatNo: b.seatNo, holdExpiresAt: holdExpiresAt.toISOString() }),
  confirmSeat: (b: Booking) => inventoryCommand('ConfirmSeat', b, { seatNo: b.seatNo }),
  reclaimSeat: (b: Booking) => inventoryCommand('ReclaimSeat', b, { seatNo: b.seatNo }),
  releaseSeat: (b: Booking, seatNo: string | null = b.seatNo) => inventoryCommand('ReleaseSeat', b, { seatNo }),

  createPayment: (b: Booking) =>
    paymentCommand('CreatePayment', b, { userId: b.userId, amount: b.price!.amount, currency: b.price!.currency }),
  checkPaymentStatus: (b: Booking) => paymentCommand('CheckPaymentStatus', b, {}),
  refundPayment: (b: Booking, reason: string) => paymentCommand('RefundPayment', b, { reason }),
};

const EVENT_BY_STATUS: Record<BookingStatus, string> = {
  PENDING: 'BookingCreated',
  SEAT_HELD: 'BookingSeatHeld',
  PAYMENT_PENDING: 'BookingPaymentStarted',
  PAID: 'BookingPaid',
  CONFIRMED: 'BookingConfirmed',
  EXPIRED: 'BookingExpired',
  CANCELLED: 'BookingCancelled',
  PAYMENT_FAILED: 'BookingPaymentFailed',
  REFUNDING: 'BookingRefundStarted',
  REFUNDED: 'BookingRefunded',
  MANUAL_REVIEW: 'BookingManualReview',
};

export function bookingStatusEvent(booking: Booking): OutboxMessage {
  return {
    aggregateType: 'Booking',
    aggregateId: booking.id,
    eventType: EVENT_BY_STATUS[booking.status],
    topic: Topics.BookingEvents,
    payload: toSnapshot(booking) satisfies BookingSnapshot,
  };
}

export interface InventoryEventPayload {
  bookingId: string;
  flightId: string;
  seatNo?: string;
  fareClass?: FareClass;
  price?: { amount: number; currency: string };
  holdExpiresAt?: string;
  reason?: string;
}

export interface PaymentEventPayload {
  bookingId: string;
  paymentId?: string;
  sessionId?: string;
  reason?: string;
}
