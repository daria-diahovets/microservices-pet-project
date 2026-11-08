import { Server } from 'http';
import Redis from 'ioredis';
import { createKafka, createLogger, Logger, startConsumer, startOutboxCleanup, startPeriodicJob, Topics, withRetry } from '@pet/common';
import { ExpireHolds } from './application/expire-holds';
import { FlightEventHandler } from './application/flight-event-handler';
import { GetSeatMap } from './application/get-seat-map';
import { ReconcileSeatGate } from './application/reconcile-seat-gate';
import { SeatCommandHandler } from './application/seat-command-handler';
import { SeatCommands } from './application/seat-commands';
import { Config, loadConfig } from './infrastructure/config';
import { createDataSource } from './infrastructure/database/data-source';
import { ensureSeatPartitions } from './infrastructure/database/seat-partitions';
import { TypeOrmUnitOfWork } from './infrastructure/database/typeorm-unit-of-work';
import { RedisSeatGate } from './infrastructure/redis-seat-gate';
import { createApp } from './presentation/app';
import { SeatController } from './presentation/seat.controller';

export interface RunningService {
  server: Server;
  stop(): Promise<void>;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export async function startInventoryService(config: Config, logger: Logger): Promise<RunningService> {
  const dataSource = createDataSource(config.DATABASE_URL, config.DB_POOL_SIZE, config.DB_POOL_TIMEOUT_MS);
  await withRetry(() => dataSource.initialize(), { label: 'Postgres connect', attempts: 10, delayMs: 2000, logger });
  const migrations = await dataSource.runMigrations();
  logger.info({ applied: migrations.map((m) => m.name) }, 'Migrations done');
  await ensureSeatPartitions(dataSource, logger);

  const redis = new Redis(config.REDIS_URL);
  redis.on('error', (err) => logger.warn({ err: err.message }, 'Redis error'));
  const gate = new RedisSeatGate(redis, logger);

  const uow = new TypeOrmUnitOfWork(dataSource);
  const seatCommands = new SeatCommands(uow, gate, config.HOLD_TTL_SECONDS);
  const flightEventHandler = new FlightEventHandler(uow, gate, logger);
  const seatCommandHandler = new SeatCommandHandler(seatCommands, logger);
  const expireHolds = new ExpireHolds(uow, gate, logger);
  const reconcileGate = new ReconcileSeatGate(uow, gate, logger);

  const app = createApp(logger, new SeatController(new GetSeatMap(uow), seatCommands), config.MAX_IN_FLIGHT_REQUESTS);
  const server = app.listen(config.PORT, () => logger.info({ port: config.PORT }, 'inventory-service started'));

  const kafka = createKafka('inventory-service', config.KAFKA_BROKERS, logger);
  const consumer = await startConsumer({
    kafka,
    groupId: 'inventory-service',
    topics: [Topics.FlightEvents, Topics.InventoryCommands],
    logger,
    partitionsConsumedConcurrently: config.KAFKA_PARTITIONS_CONCURRENCY,
    handle: (envelope, topic) =>
      topic === Topics.FlightEvents ? flightEventHandler.handle(envelope) : seatCommandHandler.handle(envelope),
  });

  await reconcileGate.execute();
  const jobs = [
    startPeriodicJob('expire-holds', config.EXPIRY_JOB_INTERVAL_MS, async () => void (await expireHolds.execute()), logger),
    startPeriodicJob('reconcile-seat-gate', config.SEAT_GATE_RECONCILE_INTERVAL_MS, async () => void (await reconcileGate.execute()), logger),
    startPeriodicJob('seat-partitions', DAY_MS, () => ensureSeatPartitions(dataSource, logger), logger),
    startOutboxCleanup(dataSource, logger, config.OUTBOX_RETENTION_MINUTES),
  ];

  return {
    server,
    async stop() {
      jobs.forEach((job) => job.stop());
      await consumer.disconnect();
      await new Promise((resolve) => server.close(resolve));
      redis.disconnect();
      await dataSource.destroy();
    },
  };
}

if (require.main === module) {
  const logger = createLogger('inventory-service');
  startInventoryService(loadConfig(), logger)
    .then((service) => {
      process.on('SIGTERM', async () => {
        logger.info('SIGTERM received, shutting down');
        await service.stop();
        process.exit(0);
      });
    })
    .catch((err) => {
      console.error('inventory-service failed to start', err);
      process.exit(1);
    });
}
