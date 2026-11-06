import { randomUUID } from 'crypto';
import { DataSource, EntityManager } from 'typeorm';
import { EventEnvelope } from './events';
import { Logger } from './logger';
import { PeriodicJob, startPeriodicJob } from './periodic-job';

// id, aggregate_type, aggregate_id, event_type, topic, payload, correlation_id, created_at, published_at.

export interface OutboxMessage {
  aggregateType: string;
  aggregateId: string;
  eventType: string;
  topic: string;
  payload: unknown;
  correlationId?: string;
}

export async function insertOutboxMessage(manager: EntityManager, message: OutboxMessage): Promise<void> {
  const id = randomUUID();
  const envelope: EventEnvelope = {
    id,
    type: message.eventType,
    aggregateId: message.aggregateId,
    occurredAt: new Date().toISOString(),
    version: 1,
    correlationId: message.correlationId ?? message.aggregateId,
    payload: message.payload,
  };
  await manager.query(
    `INSERT INTO outbox (id, aggregate_type, aggregate_id, event_type, topic, payload, correlation_id, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, now())`,
    [id, message.aggregateType, message.aggregateId, message.eventType, message.topic, JSON.stringify(envelope), envelope.correlationId],
  );
}

export function startOutboxCleanup(dataSource: DataSource, logger: Logger, retentionMinutes = 60, intervalMs = 60_000): PeriodicJob {
  return startPeriodicJob(
    'outbox-cleanup',
    intervalMs,
    async () => {
      const result = await dataSource.query(`DELETE FROM outbox WHERE created_at < now() - make_interval(mins => $1)`, [retentionMinutes]);
      const deleted = (result as [unknown[], number])[1] ?? 0;
      if (deleted > 0) logger.info({ deleted }, 'Old outbox rows removed');
    },
    logger,
  );
}
