import { Server } from 'http';
import { createKafka, createLogger, Logger, startConsumer, startOutboxCleanup, startPeriodicJob, Topics, withRetry } from '@pet/common';
import { ListManualReview, RebuildBookingView } from './application/admin-queries';
import { BookingProjector } from './application/booking-projector';
import { CancelBooking } from './application/cancel-booking';
import { CreateBooking } from './application/create-booking';
import { GetBooking } from './application/get-booking';
import { ListMyBookings } from './application/list-my-bookings';
import { PayBooking } from './application/pay-booking';
import { BookingSaga } from './application/saga/booking-saga';
import { ProcessSagaTimeouts } from './application/saga/process-saga-timeouts';
import { Config, loadConfig } from './infrastructure/config';
import { createDataSource } from './infrastructure/database/data-source';
import { TypeOrmUnitOfWork } from './infrastructure/database/typeorm-unit-of-work';
import { HttpFlightCatalog } from './infrastructure/http/http-flight-catalog';
import { KafkaBookingEventsReplay } from './infrastructure/messaging/kafka-booking-events-replay';
import { AdminController } from './presentation/admin.controller';
import { createApp } from './presentation/app';
import { BookingController } from './presentation/booking.controller';

export interface RunningService {
  server: Server;
  stop(): Promise<void>;
}

export async function startBookingService(config: Config, logger: Logger): Promise<RunningService> {
  const dataSource = createDataSource(config.DATABASE_URL, config.DB_POOL_SIZE, config.DB_POOL_TIMEOUT_MS);
  await withRetry(() => dataSource.initialize(), { label: 'Postgres connect', attempts: 10, delayMs: 2000, logger });
  const migrations = await dataSource.runMigrations();
  logger.info({ applied: migrations.map((m) => m.name) }, 'Migrations done');

  const uow = new TypeOrmUnitOfWork(dataSource);
  const kafka = createKafka('booking-service', config.KAFKA_BROKERS, logger);
  const saga = new BookingSaga(uow, config.SAGA_RETRY_DELAY_SECONDS, logger);
  const projector = new BookingProjector(uow, logger);
  const sagaTimeouts = new ProcessSagaTimeouts(uow, { retryDelaySeconds: config.SAGA_RETRY_DELAY_SECONDS, maxAttempts: config.SAGA_MAX_ATTEMPTS }, logger);

  const controller = new BookingController({
    createBooking: new CreateBooking(uow, new HttpFlightCatalog(config.FLIGHT_SERVICE_URL), config.PENDING_TIMEOUT_SECONDS),
    payBooking: new PayBooking(uow, {
      paymentWindowSeconds: config.PAYMENT_WINDOW_SECONDS,
      holdBufferSeconds: config.HOLD_BUFFER_SECONDS,
      minHoldLeftSeconds: config.MIN_HOLD_LEFT_SECONDS,
    }),
    cancelBooking: new CancelBooking(uow),
    getBooking: new GetBooking(uow),
    listMyBookings: new ListMyBookings(uow),
  });
  const admin = new AdminController(new ListManualReview(uow), new RebuildBookingView(uow, new KafkaBookingEventsReplay(kafka, logger), logger));
  const app = createApp(logger, controller, admin, config.MAX_IN_FLIGHT_REQUESTS);
  const server = app.listen(config.PORT, () => logger.info({ port: config.PORT }, 'booking-service started'));

  const sagaConsumer = await startConsumer({
    kafka,
    groupId: 'booking-saga',
    topics: [Topics.InventoryEvents, Topics.PaymentEvents],
    logger,
    partitionsConsumedConcurrently: config.KAFKA_PARTITIONS_CONCURRENCY,
    handle: (envelope) => saga.handle(envelope),
  });
  const projectorConsumer = await startConsumer({
    kafka,
    groupId: 'booking-projector',
    topics: [Topics.BookingEvents],
    logger,
    partitionsConsumedConcurrently: config.KAFKA_PARTITIONS_CONCURRENCY,
    handle: (envelope) => projector.handle(envelope),
  });

  const jobs = [
    startPeriodicJob('saga-timeouts', config.SAGA_TIMEOUT_INTERVAL_MS, async () => void (await sagaTimeouts.execute()), logger),
    startOutboxCleanup(dataSource, logger, config.OUTBOX_RETENTION_MINUTES),
  ];

  return {
    server,
    async stop() {
      jobs.forEach((job) => job.stop());
      await sagaConsumer.disconnect();
      await projectorConsumer.disconnect();
      await new Promise((resolve) => server.close(resolve));
      await dataSource.destroy();
    },
  };
}

if (require.main === module) {
  const logger = createLogger('booking-service');
  startBookingService(loadConfig(), logger)
    .then((service) => {
      process.on('SIGTERM', async () => {
        logger.info('SIGTERM received, shutting down');
        await service.stop();
        process.exit(0);
      });
    })
    .catch((err) => {
      console.error('booking-service failed to start', err);
      process.exit(1);
    });
}
