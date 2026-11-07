import { FlightNotFoundError } from '../domain/errors';
import { buildFlightView, FlightView } from './flight-view';
import { FlightCache, UnitOfWork } from './ports';

export class GetFlight {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly cache: FlightCache,
  ) {}

  async execute(flightId: string): Promise<FlightView> {
    const cached = await this.cache.get(flightId);
    if (cached) return cached;

    const view = await this.uow.run(async ({ airports, flights }) => {
      const flight = await flights.findById(flightId);
      if (!flight) throw new FlightNotFoundError(flightId);
      return buildFlightView(flight, airports);
    });

    await this.cache.set(view);
    return view;
  }
}
