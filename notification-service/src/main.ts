import express from 'express';
import { createKafka, createLogger, startConsumer, Topics, withRetry } from '@pet/common';
import { BookingEventHandler } from './application/booking-event-handler';
import { loadConfig } from './infrastructure/config';
import { createDataSource } from './infrastructure/database/data-source';
import { TypeOrmUnitOfWork } from './infrastructure/database/typeorm-unit-of-work';
import { HttpAlternativeFlights } from './infrastructure/http-alternative-flights';
import { LogEmailSender } from './infrastructure/log-email-sender';

async function main(): Promise<void> {
  const logger = createLogger('notification-service');
  const config = loadConfig();

  const dataSource = createDataSource(config.DATABASE_URL);
  await withRetry(() => dataSource.initialize(), { label: 'Postgres connect', attempts: 10, delayMs: 2000, logger });
  await dataSource.runMigrations();

  const handler = new BookingEventHandler(
    new TypeOrmUnitOfWork(dataSource),
    new LogEmailSender(logger),
    new HttpAlternativeFlights(config.SEARCH_SERVICE_URL),
    logger,
  );
  const kafka = createKafka('notification-service', config.KAFKA_BROKERS, logger);
  const consumer = await startConsumer({
    kafka,
    groupId: 'notification-service',
    topics: [Topics.BookingEvents],
    logger,
    handle: (envelope) => handler.handle(envelope),
  });

  const app = express();
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'notification-service' });
  });
  const server = app.listen(config.PORT, () => logger.info({ port: config.PORT }, 'notification-service started'));

  process.on('SIGTERM', () => {
    logger.info('SIGTERM received, shutting down');
    server.close(async () => {
      await consumer.disconnect();
      await dataSource.destroy();
      process.exit(0);
    });
  });
}

main().catch((err) => {
  console.error('notification-service failed to start', err);
  process.exit(1);
});
