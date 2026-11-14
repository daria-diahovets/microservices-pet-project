import { Logger } from '@pet/common';
import { BookingSnapshot, toSnapshot } from './booking-snapshot';
import { BookingEventsReplay, UnitOfWork } from './ports';

export class ListManualReview {
  constructor(private readonly uow: UnitOfWork) {}

  async execute(limit: number): Promise<BookingSnapshot[]> {
    const bookings = await this.uow.run(({ bookings }) => bookings.findManualReview(limit));
    return bookings.map(toSnapshot);
  }
}

export class RebuildBookingView {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly replay: BookingEventsReplay,
    private readonly logger: Logger,
  ) {}

  async execute(): Promise<{ events: number }> {
    await this.uow.run(({ views }) => views.truncate());
    const events = await this.replay.replayAll((snapshot) => this.uow.run(({ views }) => views.upsert(snapshot)));
    this.logger.info({ events }, 'booking_view rebuilt from booking.events');
    return { events };
  }
}
