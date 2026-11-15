import { DataSource, EntityManager } from 'typeorm';
import { insertOutboxMessage, markMessageProcessed } from '@pet/common';
import { Repositories, UnitOfWork } from '../../application/ports';
import { WebhookEventRepository } from '../../domain/repositories';
import { TypeOrmPaymentRepository } from './typeorm-payment.repository';

class SqlWebhookEventRepository implements WebhookEventRepository {
  constructor(private readonly manager: EntityManager) {}

  async recordIfNew(provider: string, providerEventId: string, payload: unknown): Promise<boolean> {
    const rows: unknown[] = await this.manager.query(
      `INSERT INTO psp_webhook_events (provider, provider_event_id, payload) VALUES ($1, $2, $3)
       ON CONFLICT DO NOTHING
       RETURNING provider_event_id`,
      [provider, providerEventId, JSON.stringify(payload)],
    );
    return rows.length === 1;
  }
}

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
      payments: new TypeOrmPaymentRepository(manager),
      webhookEvents: new SqlWebhookEventRepository(manager),
      outbox: { add: (message) => insertOutboxMessage(manager, message) },
    };
  }
}
