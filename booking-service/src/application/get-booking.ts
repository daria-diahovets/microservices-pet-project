import { BookingNotFoundError } from '../domain/errors';
import { BookingSnapshot, toSnapshot } from './booking-snapshot';
import { UnitOfWork } from './ports';

export class GetBooking {
  constructor(private readonly uow: UnitOfWork) {}

  async execute(userId: string, bookingId: string): Promise<BookingSnapshot> {
    const booking = await this.uow.run(({ bookings }) => bookings.findById(bookingId));
    if (!booking || booking.userId !== userId) throw new BookingNotFoundError(bookingId);
    return toSnapshot(booking);
  }
}
