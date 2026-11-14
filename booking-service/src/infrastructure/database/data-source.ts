import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { BookingOrmEntity } from './entities/booking.orm-entity';
import { CreateBookingTables1794790000000 } from './migrations/1794790000000-CreateBookingTables';

export function createDataSource(databaseUrl: string, poolSize = 30, poolTimeoutMs = 2000): DataSource {
  return new DataSource({
    type: 'postgres',
    url: databaseUrl,
    entities: [BookingOrmEntity],
    migrations: [CreateBookingTables1794790000000],
    synchronize: false,
    extra: { max: poolSize, connectionTimeoutMillis: poolTimeoutMs },
  });
}
