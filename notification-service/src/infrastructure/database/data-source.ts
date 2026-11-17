import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { CreateNotificationTables1794810000000 } from './migrations/1794810000000-CreateNotificationTables';

export function createDataSource(databaseUrl: string): DataSource {
  return new DataSource({
    type: 'postgres',
    url: databaseUrl,
    entities: [],
    migrations: [CreateNotificationTables1794810000000],
    synchronize: false,
  });
}
