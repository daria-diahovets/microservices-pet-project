import { InvalidPaymentError } from './errors';

export class Money {
  private constructor(
    public readonly amount: number,
    public readonly currency: string,
  ) {}

  static of(amount: number, currency: string): Money {
    if (!Number.isInteger(amount) || amount < 0) throw new InvalidPaymentError('Money amount must be a non-negative integer');
    if (!/^[A-Z]{3}$/.test(currency)) throw new InvalidPaymentError(`Invalid currency: ${currency}`);
    return new Money(amount, currency);
  }

  equals(amount: number, currency: string): boolean {
    return this.amount === amount && this.currency === currency;
  }
}
