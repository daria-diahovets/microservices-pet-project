import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { AirportOrmEntity } from './entities/airport.orm-entity';
import { FlightCabinOrmEntity } from './entities/flight-cabin.orm-entity';
import { FlightOrmEntity } from './entities/flight.orm-entity';
import { CreateFlightTables1794770000000 } from './migrations/1794770000000-CreateFlightTables';

export function createDataSource(databaseUrl: string): DataSource {
  return new DataSource({
    type: 'postgres',
    url: databaseUrl,
    entities: [AirportOrmEntity, FlightOrmEntity, FlightCabinOrmEntity],
    migrations: [CreateFlightTables1794770000000],
    synchronize: false,
  });
}
