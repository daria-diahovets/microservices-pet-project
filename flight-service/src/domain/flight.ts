import { randomUUID } from 'crypto';
import { FlightCancelledError, InvalidFlightError } from './errors';
import { IataCode } from './iata-code';
import { Money } from './money';

export type FareClass = 'ECONOMY' | 'BUSINESS';
export type FlightStatus = 'SCHEDULED' | 'CANCELLED';

export interface Cabin {
  fareClass: FareClass;
  firstRow: number;
  lastRow: number;
  seatLetters: string;
  price: Money;
}

export interface Amenities {
  baggageKg: number;
  carryOnKg: number;
  mealIncluded: boolean;
  wifi: boolean;
}

export interface FlightProps {
  id: string;
  flightNumber: string;
  airlineCode: string;
  origin: IataCode;
  destination: IataCode;
  departureAt: Date;
  arrivalAt: Date;
  cabins: Cabin[];
  amenities: Amenities;
  status: FlightStatus;
  version: number;
}

export type ScheduleFlightInput = Omit<FlightProps, 'id' | 'status' | 'version'>;

export function seatCount(cabin: Cabin): number {
  return (cabin.lastRow - cabin.firstRow + 1) * cabin.seatLetters.length;
}

export class Flight {
  private constructor(private props: FlightProps) {}

  static schedule(input: ScheduleFlightInput): Flight {
    if (input.origin.equals(input.destination)) {
      throw new InvalidFlightError('Origin and destination must be different');
    }
    Flight.checkTimes(input.departureAt, input.arrivalAt);
    Flight.checkCabins(input.cabins);
    return new Flight({ ...input, id: randomUUID(), status: 'SCHEDULED', version: 1 });
  }

  static restore(props: FlightProps): Flight {
    return new Flight(props);
  }

  reschedule(departureAt: Date, arrivalAt: Date): void {
    this.ensureNotCancelled();
    Flight.checkTimes(departureAt, arrivalAt);
    this.props.departureAt = departureAt;
    this.props.arrivalAt = arrivalAt;
  }

  changePrice(fareClass: FareClass, price: Money): void {
    this.ensureNotCancelled();
    const cabin = this.props.cabins.find((c) => c.fareClass === fareClass);
    if (!cabin) throw new InvalidFlightError(`Flight has no ${fareClass} cabin`);
    cabin.price = price;
  }

  changeAmenities(amenities: Amenities): void {
    this.ensureNotCancelled();
    this.props.amenities = amenities;
  }

  cancel(): boolean {
    if (this.props.status === 'CANCELLED') return false;
    this.props.status = 'CANCELLED';
    return true;
  }

  private ensureNotCancelled(): void {
    if (this.props.status === 'CANCELLED') throw new FlightCancelledError();
  }

  private static checkTimes(departureAt: Date, arrivalAt: Date): void {
    if (departureAt.getTime() <= Date.now()) {
      throw new InvalidFlightError('Departure must be in the future');
    }
    if (arrivalAt.getTime() <= departureAt.getTime()) {
      throw new InvalidFlightError('Arrival must be after departure');
    }
  }

  private static checkCabins(cabins: Cabin[]): void {
    if (cabins.length === 0) throw new InvalidFlightError('Flight must have at least one cabin');

    const classes = new Set(cabins.map((c) => c.fareClass));
    if (classes.size !== cabins.length) throw new InvalidFlightError('Each fare class can appear only once');

    for (const cabin of cabins) {
      if (cabin.firstRow < 1 || cabin.lastRow < cabin.firstRow) {
        throw new InvalidFlightError(`Invalid rows for ${cabin.fareClass}`);
      }
    }
    const sorted = [...cabins].sort((a, b) => a.firstRow - b.firstRow);
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].firstRow <= sorted[i - 1].lastRow) {
        throw new InvalidFlightError('Cabin rows must not overlap');
      }
    }
  }

  get id(): string {
    return this.props.id;
  }
  get flightNumber(): string {
    return this.props.flightNumber;
  }
  get airlineCode(): string {
    return this.props.airlineCode;
  }
  get origin(): IataCode {
    return this.props.origin;
  }
  get destination(): IataCode {
    return this.props.destination;
  }
  get departureAt(): Date {
    return this.props.departureAt;
  }
  get arrivalAt(): Date {
    return this.props.arrivalAt;
  }
  get durationMinutes(): number {
    return Math.round((this.props.arrivalAt.getTime() - this.props.departureAt.getTime()) / 60000);
  }
  get cabins(): readonly Cabin[] {
    return this.props.cabins;
  }
  get amenities(): Amenities {
    return this.props.amenities;
  }
  get status(): FlightStatus {
    return this.props.status;
  }
  get version(): number {
    return this.props.version;
  }
}
