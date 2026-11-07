import { FlightNotFoundError, FlightVersionConflictError } from '../domain/errors';
import { Amenities, FareClass } from '../domain/flight';
import { Money } from '../domain/money';
import { flightEvent } from './flight-events';
import { buildFlightView, FlightView } from './flight-view';
import { FlightCache, UnitOfWork } from './ports';

export interface UpdateFlightInput {
  version: number;
  departureAt?: Date;
  arrivalAt?: Date;
  prices?: { fareClass: FareClass; price: { amount: number; currency: string } }[];
  amenities?: Amenities;
}

export class UpdateFlight {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly cache: FlightCache,
  ) {}

  async execute(flightId: string, input: UpdateFlightInput): Promise<FlightView> {
    const view = await this.uow.run(async ({ airports, flights, outbox }) => {
      const flight = await flights.findById(flightId);
      if (!flight) throw new FlightNotFoundError(flightId);
      if (flight.version !== input.version) throw new FlightVersionConflictError();

      if (input.departureAt || input.arrivalAt) {
        flight.reschedule(input.departureAt ?? flight.departureAt, input.arrivalAt ?? flight.arrivalAt);
      }
      for (const p of input.prices ?? []) {
        flight.changePrice(p.fareClass, Money.of(p.price.amount, p.price.currency));
      }
      if (input.amenities) flight.changeAmenities(input.amenities);

      // Optimistic lock: UPDATE ... WHERE id = :id AND version = :version
      if (!(await flights.update(flight))) throw new FlightVersionConflictError();

      const saved = await flights.findById(flightId);
      const savedView = await buildFlightView(saved!, airports);
      await outbox.add(flightEvent('FlightUpdated', savedView));
      return savedView;
    });

    await this.cache.delete(flightId);
    return view;
  }
}
