import { Amenities, FareClass, Flight } from '../domain/flight';
import { IataCode } from '../domain/iata-code';
import { Money } from '../domain/money';
import { flightEvent } from './flight-events';
import { buildFlightView, FlightView } from './flight-view';
import { UnitOfWork } from './ports';

export interface CreateFlightInput {
  flightNumber: string;
  airlineCode: string;
  origin: string;
  destination: string;
  departureAt: Date;
  arrivalAt: Date;
  cabins: {
    fareClass: FareClass;
    firstRow: number;
    lastRow: number;
    seatLetters: string;
    price: { amount: number; currency: string };
  }[];
  amenities: Amenities;
}

export class CreateFlight {
  constructor(private readonly uow: UnitOfWork) {}

  async execute(input: CreateFlightInput): Promise<FlightView> {
    const flight = Flight.schedule({
      flightNumber: input.flightNumber,
      airlineCode: input.airlineCode,
      origin: IataCode.create(input.origin),
      destination: IataCode.create(input.destination),
      departureAt: input.departureAt,
      arrivalAt: input.arrivalAt,
      cabins: input.cabins.map((c) => ({ ...c, price: Money.of(c.price.amount, c.price.currency) })),
      amenities: input.amenities,
    });

    return this.uow.run(async ({ airports, flights, outbox }) => {
      const view = await buildFlightView(flight, airports);
      await flights.create(flight);
      await outbox.add(flightEvent('FlightCreated', view));
      return view;
    });
  }
}
