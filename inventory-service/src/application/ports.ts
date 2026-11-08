import { OutboxMessage } from '@pet/common';
import { FareClass } from '../domain/flight-seat';
import { InventoryFlightRepository, SeatRepository } from '../domain/repositories';

export interface OutboxWriter {
  add(message: OutboxMessage): Promise<void>;
}

export interface Repositories {
  flights: InventoryFlightRepository;
  seats: SeatRepository;
  outbox: OutboxWriter;
}

export interface UnitOfWork {
  run<T>(work: (repos: Repositories) => Promise<T>): Promise<T>;
  runOnce(messageId: string, messageType: string, work: (repos: Repositories) => Promise<void>): Promise<boolean>;
}

export type GateDecision = 'TAKEN' | 'SOLD_OUT' | 'UNKNOWN';

export interface SeatGate {
  tryTake(flightId: string, fareClass: FareClass): Promise<GateDecision>;
  adjust(flightId: string, fareClass: FareClass, delta: number): Promise<void>;
  set(flightId: string, fareClass: FareClass, available: number): Promise<void>;
}
