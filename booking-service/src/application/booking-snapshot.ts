import { Booking, BookingStatus, FareClass } from '../domain/booking';

export interface BookingSnapshot {
  bookingId: string;
  userId: string;
  userEmail: string;
  flight: { flightId: string; flightNumber: string; origin: string; destination: string; departureAt: string };
  fareClass: FareClass;
  seatNo: string | null;
  passengerName: string;
  price: { amount: number; currency: string } | null;
  status: BookingStatus;
  failureReason: string | null;
  holdExpiresAt: string | null;
  paymentDeadline: string | null;
  paymentSessionId: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export function toSnapshot(booking: Booking): BookingSnapshot {
  return {
    bookingId: booking.id,
    userId: booking.userId,
    userEmail: booking.userEmail,
    flight: { ...booking.flight, departureAt: booking.flight.departureAt.toISOString() },
    fareClass: booking.fareClass,
    seatNo: booking.seatNo,
    passengerName: booking.passengerName.value,
    price: booking.price ? { amount: booking.price.amount, currency: booking.price.currency } : null,
    status: booking.status,
    failureReason: booking.failureReason,
    holdExpiresAt: booking.holdExpiresAt?.toISOString() ?? null,
    paymentDeadline: booking.paymentDeadline?.toISOString() ?? null,
    paymentSessionId: booking.paymentSessionId,
    version: booking.version,
    createdAt: booking.createdAt.toISOString(),
    updatedAt: booking.updatedAt.toISOString(),
  };
}
