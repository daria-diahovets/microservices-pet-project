export type DomainErrorKind = 'validation' | 'not_found' | 'conflict';

export class DomainError extends Error {
  constructor(
    public readonly kind: DomainErrorKind,
    message: string,
  ) {
    super(message);
  }
}

export class InvalidFlightError extends DomainError {
  constructor(message: string) {
    super('validation', message);
  }
}

export class AirportNotFoundError extends DomainError {
  constructor(code: string) {
    super('not_found', `Airport ${code} not found`);
  }
}

export class FlightNotFoundError extends DomainError {
  constructor(id: string) {
    super('not_found', `Flight ${id} not found`);
  }
}

export class FlightAlreadyExistsError extends DomainError {
  constructor() {
    super('conflict', 'Flight with this number and departure time already exists');
  }
}

export class FlightCancelledError extends DomainError {
  constructor() {
    super('conflict', 'Flight is cancelled and cannot be changed');
  }
}

export class FlightVersionConflictError extends DomainError {
  constructor() {
    super('conflict', 'Flight was changed by someone else, reload it and retry');
  }
}
