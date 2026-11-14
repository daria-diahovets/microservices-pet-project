import { EventEnvelope, Logger } from '@pet/common';
import { BookingSnapshot } from './booking-snapshot';
import { UnitOfWork } from './ports';

export class BookingProjector {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly logger: Logger,
  ) {}

  async handle(envelope: EventEnvelope): Promise<void> {
    const processed = await this.uow.runOnce(envelope.id, envelope.type, async ({ views }) => {
      await views.upsert(envelope.payload as BookingSnapshot);
    });
    if (!processed) this.logger.info({ id: envelope.id }, 'Duplicate booking event skipped by projector');
  }
}
