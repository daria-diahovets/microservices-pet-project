import { EntityManager, In } from 'typeorm';
import { Airport } from '../../domain/airport';
import { IataCode } from '../../domain/iata-code';
import { AirportRepository } from '../../domain/repositories';
import { AirportOrmEntity } from './entities/airport.orm-entity';
import { airportToDomain } from './mappers';

export class TypeOrmAirportRepository implements AirportRepository {
  constructor(private readonly manager: EntityManager) {}

  async findAll(): Promise<Airport[]> {
    const rows = await this.manager.find(AirportOrmEntity, { order: { code: 'ASC' } });
    return rows.map(airportToDomain);
  }

  async findByCodes(codes: IataCode[]): Promise<Airport[]> {
    const rows = await this.manager.findBy(AirportOrmEntity, { code: In(codes.map((c) => c.value)) });
    return rows.map(airportToDomain);
  }
}
