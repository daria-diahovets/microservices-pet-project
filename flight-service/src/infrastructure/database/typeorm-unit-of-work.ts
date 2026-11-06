import { DataSource } from 'typeorm';
import { Repositories, UnitOfWork } from '../../application/ports';
import { TypeOrmAirportRepository } from './typeorm-airport.repository';
import { TypeOrmFlightRepository } from './typeorm-flight.repository';
import { TypeOrmOutboxWriter } from './typeorm-outbox.writer';

export class TypeOrmUnitOfWork implements UnitOfWork {
  constructor(private readonly dataSource: DataSource) {}

  run<T>(work: (repos: Repositories) => Promise<T>): Promise<T> {
    return this.dataSource.transaction((manager) =>
      work({
        airports: new TypeOrmAirportRepository(manager),
        flights: new TypeOrmFlightRepository(manager),
        outbox: new TypeOrmOutboxWriter(manager),
      }),
    );
  }
}
