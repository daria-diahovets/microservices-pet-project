export type DomainErrorKind = 'validation' | 'not_found' | 'conflict' | 'unavailable';

export class DomainError extends Error {
  constructor(
    public readonly kind: DomainErrorKind,
    message: string,
  ) {
    super(message);
  }
}

export class InvalidBookingError extends DomainError {
  constructor(message: string) {
    super('validation', message);
  }
}

export class BookingNotFoundError extends DomainError {
  constructor(id: string) {
    super('not_found', `Booking ${id} not found`);
  }
}

export class FlightNotBookableError extends DomainError {
  constructor(message: string) {
    super('conflict', message);
  }
}

export class InvalidStatusTransitionError extends DomainError {
  constructor(from: string, action: string) {
    super('conflict', `Cannot ${action} booking in status ${from}`);
  }
}

export class BookingVersionConflictError extends DomainError {
  constructor() {
    super('conflict', 'Booking was changed concurrently, retry');
  }
}

export class IdempotencyKeyReusedError extends DomainError {
  constructor() {
    super('conflict', 'Idempotency-Key was already used with a different request body');
  }
}

export class FlightCatalogUnavailableError extends DomainError {
  constructor() {
    super('unavailable', 'flight-service is unavailable, try again later');
  }
}
