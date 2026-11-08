import { EventEnvelope, Logger } from '@pet/common';
import { ExtendHoldCommand, HoldSeatCommand, SeatCommand } from './messages';
import { SeatCommands } from './seat-commands';

export class SeatCommandHandler {
  constructor(
    private readonly seatCommands: SeatCommands,
    private readonly logger: Logger,
  ) {}

  async handle(envelope: EventEnvelope): Promise<void> {
    switch (envelope.type) {
      case 'HoldSeat':
        await this.seatCommands.hold(envelope.payload as HoldSeatCommand, envelope.id);
        return;
      case 'ExtendHold':
        await this.seatCommands.extend(envelope.payload as ExtendHoldCommand, envelope.id);
        return;
      case 'ConfirmSeat':
        await this.seatCommands.confirm(envelope.payload as SeatCommand, envelope.id);
        return;
      case 'ReleaseSeat':
        await this.seatCommands.release(envelope.payload as SeatCommand, envelope.id);
        return;
      case 'ReclaimSeat':
        await this.seatCommands.reclaim(envelope.payload as SeatCommand, envelope.id);
        return;
      default:
        this.logger.warn({ type: envelope.type }, 'Unknown inventory command, skipped');
    }
  }
}
