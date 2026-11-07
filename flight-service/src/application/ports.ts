import { OutboxMessage } from '@pet/common';
import { AirportRepository, FlightRepository } from '../domain/repositories';
import { FlightView } from './flight-view';

export interface OutboxWriter {
  add(message: OutboxMessage): Promise<void>;
}

export interface Repositories {
  airports: AirportRepository;
  flights: FlightRepository;
  outbox: OutboxWriter;
}

export interface UnitOfWork {
  run<T>(work: (repos: Repositories) => Promise<T>): Promise<T>;
}

export interface FlightCache {
  get(flightId: string): Promise<FlightView | null>;
  set(view: FlightView): Promise<void>;
  delete(flightId: string): Promise<void>;
}
