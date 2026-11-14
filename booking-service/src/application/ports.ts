import { OutboxMessage } from '@pet/common';
import { BookingStatus } from '../domain/booking';
import { BookingRepository, IdempotencyRepository, SagaTimeoutRepository } from '../domain/repositories';
import { BookingSnapshot } from './booking-snapshot';

export interface OutboxWriter {
  add(message: OutboxMessage): Promise<void>;
}

export interface BookingListItem {
  bookingId: string;
  flightNumber: string;
  origin: string;
  destination: string;
  departureAt: string;
  seatNo: string | null;
  passengerName: string;
  status: BookingStatus;
  price: { amount: number; currency: string } | null;
  updatedAt: string;
}

export interface BookingViewRepository {
  upsert(snapshot: BookingSnapshot): Promise<void>;
  findByUser(userId: string, limit: number, offset: number): Promise<BookingListItem[]>;
  truncate(): Promise<void>;
}

export interface BookingEventsReplay {
  replayAll(handle: (snapshot: BookingSnapshot) => Promise<void>): Promise<number>;
}

export interface Repositories {
  bookings: BookingRepository;
  timeouts: SagaTimeoutRepository;
  idempotency: IdempotencyRepository;
  views: BookingViewRepository;
  outbox: OutboxWriter;
}

export interface UnitOfWork {
  run<T>(work: (repos: Repositories) => Promise<T>): Promise<T>;
  runOnce(messageId: string, messageType: string, work: (repos: Repositories) => Promise<void>): Promise<boolean>;
}

export interface FlightInfo {
  flightId: string;
  flightNumber: string;
  origin: string;
  destination: string;
  departureAt: Date;
  status: 'SCHEDULED' | 'CANCELLED';
  fareClasses: string[];
}

export interface FlightCatalog {
  getFlight(flightId: string): Promise<FlightInfo | null>;
}
