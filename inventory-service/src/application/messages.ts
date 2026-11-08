import { OutboxMessage, Topics } from '@pet/common';
import { FareClass, Price } from '../domain/flight-seat';

export interface HoldSeatCommand {
  bookingId: string;
  flightId: string;
  fareClass: FareClass;
  seatNo?: string | null;
}

export interface ExtendHoldCommand {
  bookingId: string;
  flightId: string;
  seatNo: string;
  holdExpiresAt: string;
}

export interface SeatCommand {
  bookingId: string;
  flightId: string;
  seatNo: string;
}

export interface FlightPayload {
  id: string;
  departureAt: string;
  status: 'SCHEDULED' | 'CANCELLED';
  cabins: { fareClass: FareClass; firstRow: number; lastRow: number; seatLetters: string; price: Price }[];
}

export type SeatReleaseReason = 'RELEASED' | 'HOLD_EXPIRED';

function inventoryEvent(eventType: string, flightId: string, bookingId: string, payload: object): OutboxMessage {
  return {
    aggregateType: 'FlightSeat',
    aggregateId: flightId,
    eventType,
    topic: Topics.InventoryEvents,
    correlationId: bookingId,
    payload: { bookingId, flightId, ...payload },
  };
}

export const InventoryEvents = {
  seatHeld: (bookingId: string, flightId: string, seat: { seatNo: string; fareClass: FareClass; price: Price; holdExpiresAt: Date }) =>
    inventoryEvent('SeatHeld', flightId, bookingId, { ...seat, holdExpiresAt: seat.holdExpiresAt.toISOString() }),
  seatHoldFailed: (bookingId: string, flightId: string, reason: string) =>
    inventoryEvent('SeatHoldFailed', flightId, bookingId, { reason }),
  seatHoldExtended: (bookingId: string, flightId: string, seatNo: string, holdExpiresAt: Date) =>
    inventoryEvent('SeatHoldExtended', flightId, bookingId, { seatNo, holdExpiresAt: holdExpiresAt.toISOString() }),
  seatHoldExtensionFailed: (bookingId: string, flightId: string, seatNo: string) =>
    inventoryEvent('SeatHoldExtensionFailed', flightId, bookingId, { seatNo }),
  seatConfirmed: (bookingId: string, flightId: string, seatNo: string) =>
    inventoryEvent('SeatConfirmed', flightId, bookingId, { seatNo }),
  seatConfirmFailed: (bookingId: string, flightId: string, seatNo: string) =>
    inventoryEvent('SeatConfirmFailed', flightId, bookingId, { seatNo }),
  seatReleased: (bookingId: string, flightId: string, seatNo: string, reason: SeatReleaseReason) =>
    inventoryEvent('SeatReleased', flightId, bookingId, { seatNo, reason }),
  seatReclaimed: (bookingId: string, flightId: string, seatNo: string) =>
    inventoryEvent('SeatReclaimed', flightId, bookingId, { seatNo }),
  seatReclaimFailed: (bookingId: string, flightId: string, seatNo: string) =>
    inventoryEvent('SeatReclaimFailed', flightId, bookingId, { seatNo }),
};
