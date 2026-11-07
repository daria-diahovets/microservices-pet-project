export type DomainErrorKind = 'validation' | 'not_found' | 'conflict';

export class DomainError extends Error {
  constructor(
    public readonly kind: DomainErrorKind,
    message: string,
  ) {
    super(message);
  }
}

export class InvalidSeatNumberError extends DomainError {
  constructor(raw: string) {
    super('validation', `Invalid seat number: ${raw}`);
  }
}

export class FlightNotFoundError extends DomainError {
  constructor(flightId: string) {
    super('not_found', `Flight ${flightId} not found in inventory`);
  }
}
