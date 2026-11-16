import { OutboxMessage, Topics } from '@pet/common';
import { Payment } from '../domain/payment';

export interface CreatePaymentCommand {
  bookingId: string;
  userId: string;
  amount: number;
  currency: string;
}

export interface BookingPaymentCommand {
  bookingId: string;
  reason?: string;
}

function paymentEvent(eventType: string, bookingId: string, payload: object): OutboxMessage {
  return {
    aggregateType: 'Payment',
    aggregateId: bookingId,
    eventType,
    topic: Topics.PaymentEvents,
    correlationId: bookingId,
    payload: { bookingId, ...payload },
  };
}

export const PaymentEvents = {
  sessionCreated: (p: Payment) =>
    paymentEvent('PaymentSessionCreated', p.bookingId, { paymentId: p.id, sessionId: p.providerSessionId }),
  succeeded: (p: Payment) =>
    paymentEvent('PaymentSucceeded', p.bookingId, { paymentId: p.id, amount: p.amount.amount, currency: p.amount.currency }),
  failed: (bookingId: string, paymentId: string | null, reason: string) =>
    paymentEvent('PaymentFailed', bookingId, { paymentId, reason }),
  refunded: (p: Payment) => paymentEvent('PaymentRefunded', p.bookingId, { paymentId: p.id }),
};

export function currentStateEvent(p: Payment): OutboxMessage | null {
  if (p.is('PROCESSING')) return PaymentEvents.sessionCreated(p);
  if (p.is('SUCCEEDED')) return PaymentEvents.succeeded(p);
  if (p.is('FAILED')) return PaymentEvents.failed(p.bookingId, p.id, p.failureReason ?? 'FAILED');
  if (p.is('REFUNDED')) return PaymentEvents.refunded(p);
  return null;
}
