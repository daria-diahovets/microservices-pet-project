import Redis from 'ioredis';
import { createLogger, startOutboxCleanup, withRetry } from '@pet/common';
import { CancelFlight } from './application/cancel-flight';
import { CreateFlight } from './application/create-flight';
import { GetFlight } from './application/get-flight';
import { ListAirports } from './application/list-airports';
import { ListFlights } from './application/list-flights';
import { UpdateFlight } from './application/update-flight';
import { RedisFlightCache } from './infrastructure/cache/redis-flight-cache';
import { loadConfig } from './infrastructure/config';
import { createDataSource } from './infrastructure/database/data-source';
import { TypeOrmUnitOfWork } from './infrastructure/database/typeorm-unit-of-work';
import { createApp } from './presentation/app';
import { FlightController } from './presentation/flight.controller';

async function main(): Promise<void> {
  const logger = createLogger('flight-service');
  const config = loadConfig();

  const dataSource = createDataSource(config.DATABASE_URL);
  await withRetry(() => dataSource.initialize(), { label: 'Postgres connect', attempts: 10, delayMs: 2000, logger });
  const migrations = await dataSource.runMigrations();
  logger.info({ applied: migrations.map((m) => m.name) }, 'Migrations done');

  const redis = new Redis(config.REDIS_URL);
  redis.on('error', (err) => logger.warn({ err: err.message }, 'Redis error'));

  const outboxCleanup = startOutboxCleanup(dataSource, logger, config.OUTBOX_RETENTION_MINUTES);

  const uow = new TypeOrmUnitOfWork(dataSource);
  const cache = new RedisFlightCache(redis, config.FLIGHT_CACHE_TTL_SECONDS, logger);

  const flightController = new FlightController({
    createFlight: new CreateFlight(uow),
    updateFlight: new UpdateFlight(uow, cache),
    cancelFlight: new CancelFlight(uow, cache),
    getFlight: new GetFlight(uow, cache),
    listFlights: new ListFlights(uow),
    listAirports: new ListAirports(uow),
  });

  // Presentation
  const app = createApp({ logger, flightController });
  const server = app.listen(config.PORT, () => {
    logger.info({ port: config.PORT }, 'flight-service started');
  });

  process.on('SIGTERM', () => {
    logger.info('SIGTERM received, shutting down');
    outboxCleanup.stop();
    server.close(async () => {
      redis.disconnect();
      await dataSource.destroy();
      process.exit(0);
    });
  });
}

main().catch((err) => {
  console.error('flight-service failed to start', err);
  process.exit(1);
});
