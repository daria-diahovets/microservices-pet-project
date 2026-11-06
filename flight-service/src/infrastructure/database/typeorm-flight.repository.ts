import { EntityManager, In, QueryFailedError } from 'typeorm';
import { FlightAlreadyExistsError } from '../../domain/errors';
import { Flight } from '../../domain/flight';
import { FlightRepository } from '../../domain/repositories';
import { FlightCabinOrmEntity } from './entities/flight-cabin.orm-entity';
import { FlightOrmEntity } from './entities/flight.orm-entity';
import { cabinsToOrm, flightToDomain, flightToOrm } from './mappers';

const PG_UNIQUE_VIOLATION = '23505';

export class TypeOrmFlightRepository implements FlightRepository {
  constructor(private readonly manager: EntityManager) {}

  async findById(id: string): Promise<Flight | null> {
    const row = await this.manager.findOneBy(FlightOrmEntity, { id });
    if (!row) return null;
    const cabins = await this.manager.findBy(FlightCabinOrmEntity, { flightId: id });
    return flightToDomain(row, cabins);
  }

  async list(limit: number, offset: number): Promise<Flight[]> {
    const rows = await this.manager.find(FlightOrmEntity, {
      order: { departureAt: 'ASC' },
      take: limit,
      skip: offset,
    });
    if (rows.length === 0) return [];

    const cabins = await this.manager.findBy(FlightCabinOrmEntity, { flightId: In(rows.map((r) => r.id)) });
    return rows.map((row) => flightToDomain(row, cabins.filter((c) => c.flightId === row.id)));
  }

  async create(flight: Flight): Promise<void> {
    const now = new Date();
    try {
      await this.manager.insert(FlightOrmEntity, { ...flightToOrm(flight), createdAt: now, updatedAt: now });
    } catch (err) {
      if (err instanceof QueryFailedError && (err.driverError as { code?: string }).code === PG_UNIQUE_VIOLATION) {
        throw new FlightAlreadyExistsError();
      }
      throw err;
    }
    await this.manager.insert(FlightCabinOrmEntity, cabinsToOrm(flight));
  }

  async update(flight: Flight): Promise<boolean> {
    const row = flightToOrm(flight);
    // UPDATE flights SET ..., version = version + 1 WHERE id = :id AND version = :version
    const result = await this.manager.update(
      FlightOrmEntity,
      { id: flight.id, version: flight.version },
      {
        departureAt: row.departureAt,
        arrivalAt: row.arrivalAt,
        status: row.status,
        amenities: row.amenities,
        version: flight.version + 1,
        updatedAt: new Date(),
      },
    );
    if (result.affected !== 1) return false;

    for (const cabin of cabinsToOrm(flight)) {
      await this.manager.update(
        FlightCabinOrmEntity,
        { flightId: cabin.flightId, fareClass: cabin.fareClass },
        { priceAmount: cabin.priceAmount, priceCurrency: cabin.priceCurrency },
      );
    }
    return true;
  }
}
