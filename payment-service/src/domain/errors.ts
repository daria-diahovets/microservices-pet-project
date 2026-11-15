export type DomainErrorKind = 'validation' | 'not_found' | 'conflict';

export class DomainError extends Error {
  constructor(
    public readonly kind: DomainErrorKind,
    message: string,
  ) {
    super(message);
  }
}

export class InvalidPaymentError extends DomainError {
  constructor(message: string) {
    super('validation', message);
  }
}

export class PaymentNotFoundError extends DomainError {
  constructor(what: string) {
    super('not_found', `Payment ${what} not found`);
  }
}

export class PaymentAmountMismatchError extends DomainError {
  constructor() {
    super('validation', 'Webhook amount or currency does not match the payment');
  }
}

export class InvalidPaymentTransitionError extends DomainError {
  constructor(from: string, action: string) {
    super('conflict', `Cannot ${action} payment in status ${from}`);
  }
}

export class PaymentVersionConflictError extends DomainError {
  constructor() {
    super('conflict', 'Payment was changed concurrently, retry');
  }
}
