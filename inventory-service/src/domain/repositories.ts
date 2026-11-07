import { FareClass, FlightSeat, InventoryFlight, Price } from './flight-seat';

export interface InventoryFlightRepository {
  findById(flightId: string): Promise<InventoryFlight | null>;
  upsert(flight: InventoryFlight): Promise<void>;
}

export interface ReleasedSeat {
  flightId: string;
  seatNo: string;
  fareClass: FareClass;
  bookingId: string;
}

export interface AvailableCount {
  flightId: string;
  fareClass: FareClass;
  available: number;
}

export interface SeatRef {
  flightId: string;
  day: string; // YYYY-MM-DD
  seatNo: string;
}

export interface SeatRepository {
  findByFlight(flightId: string, day: string): Promise<FlightSeat[]>;
  findOwnedBy(flightId: string, day: string, bookingId: string): Promise<FlightSeat | null>;
  createMany(day: string, seats: Omit<FlightSeat, 'version'>[]): Promise<void>;
  updatePrice(flightId: string, day: string, fareClass: FareClass, price: Price): Promise<void>;

  tryHold(seat: SeatRef, fareClass: FareClass, bookingId: string, expiresAt: Date, now: Date): Promise<FlightSeat | null>;
  tryHoldAnyInClass(flightId: string, day: string, fareClass: FareClass, bookingId: string, expiresAt: Date, now: Date): Promise<FlightSeat | null>;
  extendHold(seat: SeatRef, bookingId: string, expiresAt: Date): Promise<boolean>;
  confirm(seat: SeatRef, bookingId: string): Promise<boolean>;
  release(seat: SeatRef, bookingId: string): Promise<FareClass | null>;
  reclaim(seat: SeatRef, bookingId: string, now: Date): Promise<{ tookFreeSeat: boolean } | null>;
  releaseExpired(now: Date, limit: number): Promise<ReleasedSeat[]>;
  countAvailable(now: Date): Promise<AvailableCount[]>;
}
