import { Logger } from '@pet/common';
import { SeatGate, UnitOfWork } from './ports';

export class ReconcileSeatGate {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly gate: SeatGate,
    private readonly logger: Logger,
  ) {}

  async execute(): Promise<number> {
    const counts = await this.uow.run(({ seats }) => seats.countAvailable(new Date()));
    for (const c of counts) await this.gate.set(c.flightId, c.fareClass, c.available);
    this.logger.debug({ counters: counts.length }, 'Seat gate reconciled');
    return counts.length;
  }
}
