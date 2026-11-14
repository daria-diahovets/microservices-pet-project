import { RequestUser } from '@pet/common';
import { assertFareClassAvailable, Booking, FareClass } from '../domain/booking';
import { FlightCatalogUnavailableError, FlightNotBookableError, IdempotencyKeyReusedError } from '../domain/errors';
import { PassengerName } from '../domain/passenger-name';
import { toSnapshot } from './booking-snapshot';
import { bookingStatusEvent, Commands } from './messages';
import { FlightCatalog, UnitOfWork } from './ports';
import { requestHash } from './request-hash';

export interface CreateBookingInput {
  flightId: string;
  fareClass: FareClass;
  seatNo?: string;
  passengerName: string;
}

export interface HttpResult {
  status: number;
  body: unknown;
}

const ENDPOINT = 'POST /bookings';

export class CreateBooking {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly flightCatalog: FlightCatalog,
    private readonly pendingTimeoutSeconds: number,
  ) {}

  async execute(user: RequestUser, idempotencyKey: string, input: CreateBookingInput): Promise<HttpResult> {
    const flight = await this.flightCatalog.getFlight(input.flightId).catch(() => {
      throw new FlightCatalogUnavailableError();
    });
    if (!flight) throw new FlightNotBookableError(`Flight ${input.flightId} not found`);
    if (flight.status !== 'SCHEDULED') throw new FlightNotBookableError('Flight is cancelled');
    if (flight.departureAt <= new Date()) throw new FlightNotBookableError('Flight has already departed');
    assertFareClassAvailable(input.fareClass, flight.fareClasses);

    const booking = Booking.create({
      userId: user.userId,
      userEmail: user.email,
      flight: {
        flightId: flight.flightId,
        flightNumber: flight.flightNumber,
        origin: flight.origin,
        destination: flight.destination,
        departureAt: flight.departureAt,
      },
      fareClass: input.fareClass,
      requestedSeatNo: input.seatNo?.toUpperCase() ?? null,
      passengerName: PassengerName.create(input.passengerName),
    });
    const hash = requestHash(input);

    return this.uow.run(async (repos) => {
      const stored = await repos.idempotency.start(user.userId, ENDPOINT, idempotencyKey, hash);
      if (stored) {
        if (stored.requestHash !== hash) throw new IdempotencyKeyReusedError();
        return { status: stored.status, body: stored.body };
      }

      await repos.bookings.create(booking);
      await repos.outbox.add(bookingStatusEvent(booking));
      await repos.outbox.add(Commands.holdSeat(booking));
      await repos.timeouts.schedule(booking.id, 'HOLD_EXPIRY', new Date(Date.now() + this.pendingTimeoutSeconds * 1000));

      const response = { status: 202, body: { booking: toSnapshot(booking) } };
      await repos.idempotency.complete(user.userId, ENDPOINT, idempotencyKey, response);
      return response;
    });
  }
}
