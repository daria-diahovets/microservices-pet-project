import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { CreateInventoryTables1794780000000 } from './migrations/1794780000000-CreateInventoryTables';

export function createDataSource(databaseUrl: string, poolSize = 40, poolTimeoutMs = 2000): DataSource {
  return new DataSource({
    type: 'postgres',
    url: databaseUrl,
    entities: [],
    migrations: [CreateInventoryTables1794780000000],
    synchronize: false,
    extra: { max: poolSize, connectionTimeoutMillis: poolTimeoutMs },
  });
}
