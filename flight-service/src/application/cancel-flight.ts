import { FlightNotFoundError, FlightVersionConflictError } from '../domain/errors';
import { flightEvent } from './flight-events';
import { buildFlightView, FlightView } from './flight-view';
import { FlightCache, UnitOfWork } from './ports';

export class CancelFlight {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly cache: FlightCache,
  ) {}

  async execute(flightId: string): Promise<FlightView> {
    const view = await this.uow.run(async ({ airports, flights, outbox }) => {
      const flight = await flights.findById(flightId);
      if (!flight) throw new FlightNotFoundError(flightId);

      if (!flight.cancel()) return buildFlightView(flight, airports);

      if (!(await flights.update(flight))) throw new FlightVersionConflictError();

      const saved = await flights.findById(flightId);
      const savedView = await buildFlightView(saved!, airports);
      await outbox.add(flightEvent('FlightCancelled', savedView));
      return savedView;
    });

    await this.cache.delete(flightId);
    return view;
  }
}
