import { FlightView, toFlightView } from './flight-view';
import { UnitOfWork } from './ports';

export class ListFlights {
  constructor(private readonly uow: UnitOfWork) {}

  async execute(limit: number, offset: number): Promise<FlightView[]> {
    return this.uow.run(async ({ airports, flights }) => {
      const found = await flights.list(limit, offset);
      const allAirports = await airports.findAll();
      return found.map((flight) => toFlightView(flight, allAirports));
    });
  }
}
