import { OutboxMessage } from '@pet/common';
import { departureDay, FareClass, FlightSeat, isOnSale } from '../domain/flight-seat';
import { SeatRef } from '../domain/repositories';
import { SeatNumber } from '../domain/seat-number';
import { ExtendHoldCommand, HoldSeatCommand, InventoryEvents, SeatCommand } from './messages';
import { Repositories, SeatGate, UnitOfWork } from './ports';

export type HoldResult = { ok: true; seat: FlightSeat; repeated: boolean } | { ok: false; reason: string };

type Emit = (message: OutboxMessage) => Promise<void>;
type Work<T> = (repos: Repositories, emit: Emit) => Promise<T>;

export class SeatCommands {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly gate: SeatGate,
    private readonly holdTtlSeconds: number,
  ) {}

  async hold(cmd: HoldSeatCommand, messageId?: string): Promise<HoldResult | null> {
    const decision = await this.gate.tryTake(cmd.flightId, cmd.fareClass);
    if (decision === 'SOLD_OUT') {
      const rejected: HoldResult = { ok: false, reason: 'NO_SEATS_IN_CLASS' };
      if (messageId) await this.inTransaction(messageId, 'HoldSeat', (_repos, emit) => emit(holdAnswer(cmd, rejected)));
      return rejected;
    }

    const result = await this.inTransaction(messageId, 'HoldSeat', async (repos, emit) => {
      const held = await this.tryHold(repos, cmd);
      await emit(holdAnswer(cmd, held));
      return held;
    });

    if (decision === 'TAKEN' && (!result || !result.ok || result.repeated)) {
      await this.gate.adjust(cmd.flightId, cmd.fareClass, +1);
    }
    return result;
  }

  private async tryHold(repos: Repositories, cmd: HoldSeatCommand): Promise<HoldResult> {
    const now = new Date();
    const flight = await repos.flights.findById(cmd.flightId);
    if (!flight) return { ok: false, reason: 'FLIGHT_NOT_FOUND' };
    if (!isOnSale(flight, now)) return { ok: false, reason: 'FLIGHT_NOT_ON_SALE' };
    const day = departureDay(flight);

    const owned = await repos.seats.findOwnedBy(cmd.flightId, day, cmd.bookingId);
    if (owned) return { ok: true, seat: owned, repeated: true };

    const expiresAt = new Date(now.getTime() + this.holdTtlSeconds * 1000);
    if (cmd.seatNo) {
      let seatNo: string;
      try {
        seatNo = SeatNumber.create(cmd.seatNo).value;
      } catch {
        return { ok: false, reason: 'INVALID_SEAT_NUMBER' };
      }
      const seat = await repos.seats.tryHold({ flightId: cmd.flightId, day, seatNo }, cmd.fareClass, cmd.bookingId, expiresAt, now);
      return seat ? { ok: true, seat, repeated: false } : { ok: false, reason: 'SEAT_NOT_AVAILABLE' };
    }
    const seat = await repos.seats.tryHoldAnyInClass(cmd.flightId, day, cmd.fareClass, cmd.bookingId, expiresAt, now);
    return seat ? { ok: true, seat, repeated: false } : { ok: false, reason: 'NO_SEATS_IN_CLASS' };
  }

  async extend(cmd: ExtendHoldCommand, messageId?: string): Promise<boolean | null> {
    return this.inTransaction(messageId, 'ExtendHold', async (repos, emit) => {
      const ref = await seatRef(repos, cmd);
      const expiresAt = new Date(cmd.holdExpiresAt);
      const ok = ref ? await repos.seats.extendHold(ref, cmd.bookingId, expiresAt) : false;
      await emit(
        ok
          ? InventoryEvents.seatHoldExtended(cmd.bookingId, cmd.flightId, cmd.seatNo, expiresAt)
          : InventoryEvents.seatHoldExtensionFailed(cmd.bookingId, cmd.flightId, cmd.seatNo),
      );
      return ok;
    });
  }

  async confirm(cmd: SeatCommand, messageId?: string): Promise<boolean | null> {
    return this.inTransaction(messageId, 'ConfirmSeat', async (repos, emit) => {
      const ref = await seatRef(repos, cmd);
      const ok = ref ? await repos.seats.confirm(ref, cmd.bookingId) : false;
      await emit(
        ok ? InventoryEvents.seatConfirmed(cmd.bookingId, cmd.flightId, cmd.seatNo) : InventoryEvents.seatConfirmFailed(cmd.bookingId, cmd.flightId, cmd.seatNo),
      );
      return ok;
    });
  }

  async release(cmd: SeatCommand, messageId?: string): Promise<boolean | null> {
    const fareClass = await this.inTransaction(messageId, 'ReleaseSeat', async (repos, emit) => {
      const ref = await seatRef(repos, cmd);
      const released = ref ? await repos.seats.release(ref, cmd.bookingId) : null;
      if (released) await emit(InventoryEvents.seatReleased(cmd.bookingId, cmd.flightId, cmd.seatNo, 'RELEASED'));
      return released;
    });
    if (fareClass) await this.gate.adjust(cmd.flightId, fareClass, +1);
    return fareClass !== null;
  }

  async reclaim(cmd: SeatCommand, messageId?: string): Promise<boolean | null> {
    const outcome = await this.inTransaction(messageId, 'ReclaimSeat', async (repos, emit) => {
      const now = new Date();
      const flight = await repos.flights.findById(cmd.flightId);
      const ref = flight && isOnSale(flight, now) ? { flightId: cmd.flightId, day: departureDay(flight), seatNo: cmd.seatNo } : null;
      const result = ref ? await repos.seats.reclaim(ref, cmd.bookingId, now) : null;
      await emit(
        result ? InventoryEvents.seatReclaimed(cmd.bookingId, cmd.flightId, cmd.seatNo) : InventoryEvents.seatReclaimFailed(cmd.bookingId, cmd.flightId, cmd.seatNo),
      );
      if (!result) return { ok: false, freeSeatClass: null };
      const seat = result.tookFreeSeat ? await repos.seats.findOwnedBy(cmd.flightId, ref!.day, cmd.bookingId) : null;
      return { ok: true, freeSeatClass: seat?.fareClass ?? null };
    });
    if (outcome?.freeSeatClass) await this.gate.adjust(cmd.flightId, outcome.freeSeatClass as FareClass, -1);
    return outcome ? outcome.ok : null;
  }

  private async inTransaction<T>(messageId: string | undefined, type: string, work: Work<T>): Promise<T | null> {
    if (!messageId) return this.uow.run((repos) => work(repos, async () => {}));

    let result: T | null = null;
    await this.uow.runOnce(messageId, type, async (repos) => {
      result = await work(repos, (message) => repos.outbox.add(message));
    });
    return result;
  }
}

function holdAnswer(cmd: HoldSeatCommand, result: HoldResult): OutboxMessage {
  return result.ok
    ? InventoryEvents.seatHeld(cmd.bookingId, cmd.flightId, { ...result.seat, holdExpiresAt: result.seat.holdExpiresAt! })
    : InventoryEvents.seatHoldFailed(cmd.bookingId, cmd.flightId, result.reason);
}

async function seatRef(repos: Repositories, cmd: SeatCommand): Promise<SeatRef | null> {
  const flight = await repos.flights.findById(cmd.flightId);
  return flight ? { flightId: cmd.flightId, day: departureDay(flight), seatNo: cmd.seatNo } : null;
}
