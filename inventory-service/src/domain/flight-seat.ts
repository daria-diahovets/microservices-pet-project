export type FareClass = 'ECONOMY' | 'BUSINESS';
export type SeatStatus = 'AVAILABLE' | 'HELD' | 'SOLD';

export interface Price {
  amount: number;
  currency: string;
}

export interface FlightSeat {
  flightId: string;
  seatNo: string;
  fareClass: FareClass;
  price: Price;
  status: SeatStatus;
  heldBy: string | null;
  holdExpiresAt: Date | null;
  version: number;
}

export function effectiveStatus(seat: FlightSeat, now: Date): SeatStatus {
  if (seat.status === 'HELD' && seat.holdExpiresAt !== null && seat.holdExpiresAt < now) return 'AVAILABLE';
  return seat.status;
}

export interface InventoryFlight {
  flightId: string;
  status: 'SCHEDULED' | 'CANCELLED';
  departureAt: Date;
}

export function isOnSale(flight: InventoryFlight, now: Date): boolean {
  return flight.status === 'SCHEDULED' && flight.departureAt > now;
}

export function departureDay(flight: InventoryFlight): string {
  return flight.departureAt.toISOString().slice(0, 10);
}
