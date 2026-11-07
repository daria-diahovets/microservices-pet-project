import { Airport } from '../domain/airport';
import { AirportNotFoundError } from '../domain/errors';
import { FareClass, Flight, FlightStatus, seatCount } from '../domain/flight';
import { AirportRepository } from '../domain/repositories';

export interface AirportView {
  code: string;
  name: string;
  city: string;
  country: string;
  timezone: string;
}

export interface CabinView {
  fareClass: FareClass;
  firstRow: number;
  lastRow: number;
  seatLetters: string;
  seatCount: number;
  price: { amount: number; currency: string };
}

export interface FlightView {
  id: string;
  flightNumber: string;
  airlineCode: string;
  origin: AirportView;
  destination: AirportView;
  departureAt: string;
  arrivalAt: string;
  durationMinutes: number;
  status: FlightStatus;
  cabins: CabinView[];
  amenities: { baggageKg: number; carryOnKg: number; mealIncluded: boolean; wifi: boolean };
  version: number;
}

function toAirportView(airport: Airport): AirportView {
  return {
    code: airport.code.value,
    name: airport.name,
    city: airport.city,
    country: airport.country,
    timezone: airport.timezone,
  };
}

export function toFlightView(flight: Flight, airports: Airport[]): FlightView {
  const find = (code: string): Airport => {
    const airport = airports.find((a) => a.code.value === code);
    if (!airport) throw new AirportNotFoundError(code);
    return airport;
  };

  return {
    id: flight.id,
    flightNumber: flight.flightNumber,
    airlineCode: flight.airlineCode,
    origin: toAirportView(find(flight.origin.value)),
    destination: toAirportView(find(flight.destination.value)),
    departureAt: flight.departureAt.toISOString(),
    arrivalAt: flight.arrivalAt.toISOString(),
    durationMinutes: flight.durationMinutes,
    status: flight.status,
    cabins: flight.cabins.map((cabin) => ({
      fareClass: cabin.fareClass,
      firstRow: cabin.firstRow,
      lastRow: cabin.lastRow,
      seatLetters: cabin.seatLetters,
      seatCount: seatCount(cabin),
      price: { amount: cabin.price.amount, currency: cabin.price.currency },
    })),
    amenities: { ...flight.amenities },
    version: flight.version,
  };
}

export async function buildFlightView(flight: Flight, airports: AirportRepository): Promise<FlightView> {
  const found = await airports.findByCodes([flight.origin, flight.destination]);
  return toFlightView(flight, found);
}
