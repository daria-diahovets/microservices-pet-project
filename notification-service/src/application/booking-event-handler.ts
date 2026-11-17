import { EventEnvelope, Logger } from '@pet/common';
import { BookingInfo, buildNotification, Notification } from '../domain/notification';
import { AlternativeFlights, EmailSender, UnitOfWork } from './ports';

const OFFER_ALTERNATIVES_FOR = ['SEAT_TAKEN', 'LATE_PAYMENT', 'SEAT_LOST'];

export class BookingEventHandler {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly email: EmailSender,
    private readonly alternatives: AlternativeFlights,
    private readonly logger: Logger,
  ) {}

  async handle(envelope: EventEnvelope): Promise<void> {
    const booking = envelope.payload as BookingInfo;

    let alternatives: string[] = [];
    if (envelope.type === 'BookingRefunded' && OFFER_ALTERNATIVES_FOR.includes(booking.failureReason ?? '')) {
      alternatives = await this.alternatives
        .find(booking.flight.origin, booking.flight.destination, new Date(booking.flight.departureAt), booking.flight.flightId)
        .catch((err) => {
          this.logger.warn({ err }, 'Alternative flights unavailable');
          return [];
        });
    }

    let notification: Notification | null = null;
    const processed = await this.uow.runOnce(envelope.id, envelope.type, async ({ notifications }) => {
      notification = buildNotification(envelope.type, booking, alternatives);
      if (notification) await notifications.create(notification);
    });

    if (!processed) {
      this.logger.info({ id: envelope.id, type: envelope.type }, 'Duplicate booking event skipped');
      return;
    }
    if (notification) await this.email.send(notification);
  }
}
