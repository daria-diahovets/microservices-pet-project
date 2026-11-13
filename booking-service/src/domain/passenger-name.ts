import { InvalidBookingError } from './errors';

export class PassengerName {
  private constructor(public readonly value: string) {}

  static create(raw: string): PassengerName {
    const value = raw.trim().replace(/\s+/g, ' ').toUpperCase();
    if (!/^[A-Z][A-Z -]{1,99}$/.test(value)) {
      throw new InvalidBookingError('Passenger name must be 2-100 latin letters, spaces or hyphens');
    }
    return new PassengerName(value);
  }
}
