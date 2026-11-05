import { InvalidFlightError } from './errors';

export class IataCode {
  private constructor(public readonly value: string) {}

  static create(raw: string): IataCode {
    const value = raw.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(value)) {
      throw new InvalidFlightError(`Invalid IATA code: ${raw}`);
    }
    return new IataCode(value);
  }

  equals(other: IataCode): boolean {
    return this.value === other.value;
  }
}
