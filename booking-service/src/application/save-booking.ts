import { OutboxMessage } from '@pet/common';
import { Booking, BookingStatus } from '../domain/booking';
import { BookingVersionConflictError } from '../domain/errors';
import { bookingStatusEvent } from './messages';
import { Repositories } from './ports';

export async function saveBooking(
  repos: Repositories,
  booking: Booking,
  statusBefore: BookingStatus,
  commands: OutboxMessage[] = [],
): Promise<void> {
  if (!(await repos.bookings.update(booking))) throw new BookingVersionConflictError();

  if (booking.status !== statusBefore) await repos.outbox.add(bookingStatusEvent(booking));
  for (const command of commands) await repos.outbox.add(command);
}
