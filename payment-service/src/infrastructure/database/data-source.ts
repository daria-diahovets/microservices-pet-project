import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { PaymentOrmEntity } from './entities/payment.orm-entity';
import { CreatePaymentTables1794800000000 } from './migrations/1794800000000-CreatePaymentTables';

export function createDataSource(databaseUrl: string): DataSource {
  return new DataSource({
    type: 'postgres',
    url: databaseUrl,
    entities: [PaymentOrmEntity],
    migrations: [CreatePaymentTables1794800000000],
    synchronize: false,
  });
}
