import { InvalidFlightError } from './errors';

export class Money {
  private constructor(
    public readonly amount: number,
    public readonly currency: string,
  ) {}

  static of(amount: number, currency: string): Money {
    if (!Number.isInteger(amount) || amount < 0) {
      throw new InvalidFlightError('Money amount must be a non-negative integer in minor units');
    }
    if (!/^[A-Z]{3}$/.test(currency)) {
      throw new InvalidFlightError(`Invalid currency: ${currency}`);
    }
    return new Money(amount, currency);
  }
}
