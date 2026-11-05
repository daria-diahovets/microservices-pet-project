import { Airport } from './airport';
import { Flight } from './flight';
import { IataCode } from './iata-code';

export interface AirportRepository {
  findAll(): Promise<Airport[]>;
  findByCodes(codes: IataCode[]): Promise<Airport[]>;
}

export interface FlightRepository {
  findById(id: string): Promise<Flight | null>;
  list(limit: number, offset: number): Promise<Flight[]>;
  create(flight: Flight): Promise<void>;
  update(flight: Flight): Promise<boolean>;
}
