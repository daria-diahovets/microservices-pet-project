import { InvalidSeatNumberError } from './errors';

export class SeatNumber {
  private constructor(public readonly value: string) {}

  static create(raw: string): SeatNumber {
    const value = raw.trim().toUpperCase();
    if (!/^[1-9]\d{0,2}[A-Z]$/.test(value)) throw new InvalidSeatNumberError(raw);
    return new SeatNumber(value);
  }

  static forCabin(firstRow: number, lastRow: number, seatLetters: string): SeatNumber[] {
    const seats: SeatNumber[] = [];
    for (let row = firstRow; row <= lastRow; row++) {
      for (const letter of seatLetters) seats.push(new SeatNumber(`${row}${letter}`));
    }
    return seats;
  }
}
