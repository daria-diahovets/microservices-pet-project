import { AirportView } from './flight-view';
import { UnitOfWork } from './ports';

export class ListAirports {
  constructor(private readonly uow: UnitOfWork) {}

  async execute(): Promise<AirportView[]> {
    const airports = await this.uow.run(({ airports }) => airports.findAll());
    return airports.map((a) => ({ code: a.code.value, name: a.name, city: a.city, country: a.country, timezone: a.timezone }));
  }
}
