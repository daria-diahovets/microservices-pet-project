import { randomUUID } from 'crypto';

export type Channel = 'EMAIL';

export interface Notification {
  id: string;
  bookingId: string;
  userId: string;
  recipient: string;
  channel: Channel;
  template: string;
  subject: string;
  body: string;
  createdAt: Date;
}

export interface BookingInfo {
  bookingId: string;
  userId: string;
  userEmail: string;
  flight: { flightId: string; flightNumber: string; origin: string; destination: string; departureAt: string };
  seatNo: string | null;
  passengerName: string;
  price: { amount: number; currency: string } | null;
  failureReason: string | null;
}

function formatPrice(price: BookingInfo['price']): string {
  return price ? `${(price.amount / 100).toFixed(2)} ${price.currency}` : '-';
}

const TEMPLATES: Record<string, (b: BookingInfo, alternatives: string[]) => { subject: string; body: string }> = {
  BookingConfirmed: (b) => ({
    subject: `Ticket confirmed: ${b.flight.flightNumber} ${b.flight.origin} -> ${b.flight.destination}`,
    body: `${b.passengerName}, your seat is ${b.seatNo}, departure ${b.flight.departureAt}. Paid ${formatPrice(b.price)}.`,
  }),
  BookingExpired: (b) => ({
    subject: `Booking expired: ${b.flight.flightNumber}`,
    body: `The booking was not paid in time (${b.failureReason}). The seat has been released.`,
  }),
  BookingCancelled: (b) => ({
    subject: `Booking cancelled: ${b.flight.flightNumber}`,
    body: `The booking has been cancelled (${b.failureReason}).`,
  }),
  BookingPaymentFailed: (b) => ({
    subject: `Payment failed: ${b.flight.flightNumber}`,
    body: `The payment was declined (${b.failureReason}). The seat has been released, please try booking again.`,
  }),
  BookingRefunded: (b, alternatives) => ({
    subject: `Refund: ${b.flight.flightNumber}`,
    body:
      `We refunded ${formatPrice(b.price)} (${b.failureReason}).` +
      (alternatives.length
        ? ` Other flights ${b.flight.origin} -> ${b.flight.destination}: ${alternatives.join('; ')}.`
        : ` Check other flights ${b.flight.origin} -> ${b.flight.destination}.`),
  }),
  BookingManualReview: (b) => ({
    subject: `Booking under review: ${b.flight.flightNumber}`,
    body: `Something went wrong with your booking (${b.failureReason}). We are reviewing it manually and will let you know. Your money is safe.`,
  }),
};

export function buildNotification(eventType: string, booking: BookingInfo, alternatives: string[] = []): Notification | null {
  const template = TEMPLATES[eventType];
  if (!template) return null;
  const { subject, body } = template(booking, alternatives);
  return {
    id: randomUUID(),
    bookingId: booking.bookingId,
    userId: booking.userId,
    recipient: booking.userEmail,
    channel: 'EMAIL',
    template: eventType,
    subject,
    body,
    createdAt: new Date(),
  };
}
