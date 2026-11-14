import { OutboxMessage, RequestUser } from '@pet/common';
import { BookingNotFoundError } from '../domain/errors';
import { BookingSnapshot, toSnapshot } from './booking-snapshot';
import { Commands } from './messages';
import { UnitOfWork } from './ports';
import { saveBooking } from './save-booking';

export class CancelBooking {
  constructor(private readonly uow: UnitOfWork) {}

  async execute(user: RequestUser, bookingId: string): Promise<BookingSnapshot> {
    return this.uow.run(async (repos) => {
      const booking = await repos.bookings.findById(bookingId);
      if (!booking || booking.userId !== user.userId) throw new BookingNotFoundError(bookingId);

      const statusBefore = booking.status;
      const outcome = booking.cancelByUser();
      if (outcome === 'NOTHING_TO_DO') return toSnapshot(booking);

      const commands: OutboxMessage[] = [];
      if (booking.seatNo) commands.push(Commands.releaseSeat(booking));
      if (outcome === 'REFUND_REQUIRED') commands.push(Commands.refundPayment(booking, 'CANCELLED_BY_USER'));

      await saveBooking(repos, booking, statusBefore, commands);
      return toSnapshot(booking);
    });
  }
}
