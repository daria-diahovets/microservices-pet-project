import { Airport } from '../../domain/airport';
import { FareClass, Flight, FlightStatus } from '../../domain/flight';
import { IataCode } from '../../domain/iata-code';
import { Money } from '../../domain/money';
import { AirportOrmEntity } from './entities/airport.orm-entity';
import { FlightCabinOrmEntity } from './entities/flight-cabin.orm-entity';
import { FlightOrmEntity } from './entities/flight.orm-entity';

export function airportToDomain(row: AirportOrmEntity): Airport {
  return {
    code: IataCode.create(row.code),
    name: row.name,
    city: row.city,
    country: row.country,
    timezone: row.timezone,
  };
}

export function flightToDomain(row: FlightOrmEntity, cabins: FlightCabinOrmEntity[]): Flight {
  return Flight.restore({
    id: row.id,
    flightNumber: row.flightNumber,
    airlineCode: row.airlineCode,
    origin: IataCode.create(row.originCode),
    destination: IataCode.create(row.destinationCode),
    departureAt: row.departureAt,
    arrivalAt: row.arrivalAt,
    cabins: cabins
      .sort((a, b) => a.firstRow - b.firstRow)
      .map((c) => ({
        fareClass: c.fareClass as FareClass,
        firstRow: c.firstRow,
        lastRow: c.lastRow,
        seatLetters: c.seatLetters,
        price: Money.of(c.priceAmount, c.priceCurrency),
      })),
    amenities: row.amenities,
    status: row.status as FlightStatus,
    version: row.version,
  });
}

export function flightToOrm(flight: Flight): FlightOrmEntity {
  const row = new FlightOrmEntity();
  row.id = flight.id;
  row.flightNumber = flight.flightNumber;
  row.airlineCode = flight.airlineCode;
  row.originCode = flight.origin.value;
  row.destinationCode = flight.destination.value;
  row.departureAt = flight.departureAt;
  row.arrivalAt = flight.arrivalAt;
  row.status = flight.status;
  row.amenities = flight.amenities;
  row.version = flight.version;
  return row;
}

export function cabinsToOrm(flight: Flight): FlightCabinOrmEntity[] {
  return flight.cabins.map((cabin) => {
    const row = new FlightCabinOrmEntity();
    row.flightId = flight.id;
    row.fareClass = cabin.fareClass;
    row.firstRow = cabin.firstRow;
    row.lastRow = cabin.lastRow;
    row.seatLetters = cabin.seatLetters;
    row.priceAmount = cabin.price.amount;
    row.priceCurrency = cabin.price.currency;
    return row;
  });
}
