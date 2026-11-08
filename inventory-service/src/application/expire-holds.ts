import { Logger } from '@pet/common';
import { InventoryEvents } from './messages';
import { SeatGate, UnitOfWork } from './ports';

export class ExpireHolds {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly gate: SeatGate,
    private readonly logger: Logger,
    private readonly batchSize = 500,
  ) {}

  async execute(): Promise<number> {
    const released = await this.uow.run(async ({ seats, outbox }) => {
      const expired = await seats.releaseExpired(new Date(), this.batchSize);
      for (const hold of expired) {
        await outbox.add(InventoryEvents.seatReleased(hold.bookingId, hold.flightId, hold.seatNo, 'HOLD_EXPIRED'));
      }
      return expired;
    });
    for (const seat of released) await this.gate.adjust(seat.flightId, seat.fareClass, +1);
    if (released.length > 0) this.logger.info({ released: released.length }, 'Expired holds released');
    return released.length;
  }
}
