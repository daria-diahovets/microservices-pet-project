import { Booking, BookingStatus, FareClass } from '../../domain/booking';
import { Money } from '../../domain/money';
import { PassengerName } from '../../domain/passenger-name';
import { BookingOrmEntity } from './entities/booking.orm-entity';

export function bookingToDomain(row: BookingOrmEntity): Booking {
  return Booking.restore({
    id: row.id,
    userId: row.userId,
    userEmail: row.userEmail,
    flight: {
      flightId: row.flightId,
      flightNumber: row.flightNumber,
      origin: row.originCode,
      destination: row.destinationCode,
      departureAt: row.departureAt,
    },
    fareClass: row.fareClass as FareClass,
    requestedSeatNo: row.requestedSeatNo,
    seatNo: row.seatNo,
    passengerName: PassengerName.create(row.passengerName),
    price: row.priceAmount !== null && row.priceCurrency !== null ? Money.of(row.priceAmount, row.priceCurrency) : null,
    status: row.status as BookingStatus,
    holdExpiresAt: row.holdExpiresAt,
    paymentDeadline: row.paymentDeadline,
    paymentId: row.paymentId,
    paymentSessionId: row.paymentSessionId,
    failureReason: row.failureReason,
    version: row.version,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

export function bookingToOrm(booking: Booking): BookingOrmEntity {
  const row = new BookingOrmEntity();
  row.id = booking.id;
  row.userId = booking.userId;
  row.userEmail = booking.userEmail;
  row.flightId = booking.flight.flightId;
  row.flightNumber = booking.flight.flightNumber;
  row.originCode = booking.flight.origin;
  row.destinationCode = booking.flight.destination;
  row.departureAt = booking.flight.departureAt;
  row.fareClass = booking.fareClass;
  row.requestedSeatNo = booking.requestedSeatNo;
  row.seatNo = booking.seatNo;
  row.passengerName = booking.passengerName.value;
  row.priceAmount = booking.price?.amount ?? null;
  row.priceCurrency = booking.price?.currency ?? null;
  row.status = booking.status;
  row.holdExpiresAt = booking.holdExpiresAt;
  row.paymentDeadline = booking.paymentDeadline;
  row.paymentId = booking.paymentId;
  row.paymentSessionId = booking.paymentSessionId;
  row.failureReason = booking.failureReason;
  row.version = booking.version;
  row.createdAt = booking.createdAt;
  row.updatedAt = booking.updatedAt;
  return row;
}
