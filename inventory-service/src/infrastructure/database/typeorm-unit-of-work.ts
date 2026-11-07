import { DataSource, EntityManager } from 'typeorm';
import { insertOutboxMessage, markMessageProcessed } from '@pet/common';
import { Repositories, UnitOfWork } from '../../application/ports';
import { SqlInventoryFlightRepository } from './sql-inventory-flight.repository';
import { SqlSeatRepository } from './sql-seat.repository';

export class TypeOrmUnitOfWork implements UnitOfWork {
  constructor(private readonly dataSource: DataSource) {}

  run<T>(work: (repos: Repositories) => Promise<T>): Promise<T> {
    return this.dataSource.transaction((manager) => work(this.repositories(manager)));
  }

  runOnce(messageId: string, messageType: string, work: (repos: Repositories) => Promise<void>): Promise<boolean> {
    return this.dataSource.transaction(async (manager) => {
      if (!(await markMessageProcessed(manager, messageId, messageType))) return false;
      await work(this.repositories(manager));
      return true;
    });
  }

  private repositories(manager: EntityManager): Repositories {
    return {
      flights: new SqlInventoryFlightRepository(manager),
      seats: new SqlSeatRepository(manager),
      outbox: { add: (message) => insertOutboxMessage(manager, message) },
    };
  }
}
