import { Server } from 'http';
import { createKafka, createLogger, createProducer, Logger, startConsumer, startOutboxCleanup, startPeriodicJob, Topics, withRetry } from '@pet/common';
import { CreatePayment } from './application/create-payment';
import { GetPaymentByBooking } from './application/get-payment';
import { HandlePspWebhook } from './application/handle-psp-webhook';
import { PaymentCommandHandler } from './application/payment-command-handler';
import { ReconcilePayment } from './application/reconcile-payment';
import { ReconcileStuckPayments } from './application/reconcile-stuck-payments';
import { RefundPayment } from './application/refund-payment';
import { Config, loadConfig } from './infrastructure/config';
import { createDataSource } from './infrastructure/database/data-source';
import { TypeOrmUnitOfWork } from './infrastructure/database/typeorm-unit-of-work';
import { KafkaDeadLetterQueue } from './infrastructure/messaging/kafka-dead-letter-queue';
import { KafkaRetryScheduler } from './infrastructure/messaging/kafka-retry-scheduler';
import { startRetryConsumer } from './infrastructure/messaging/retry-consumer';
import { FakePspProvider } from './infrastructure/psp/fake-psp-provider';
import { MockPspSimulator } from './infrastructure/psp/mock-psp-simulator';
import { ResilientPaymentProvider } from './infrastructure/psp/resilient-payment-provider';
import { AdminController } from './presentation/admin.controller';
import { createApp } from './presentation/app';
import { PaymentController } from './presentation/payment.controller';

export interface RunningService {
  server: Server;
  stop(): Promise<void>;
}

export async function startPaymentService(config: Config, logger: Logger): Promise<RunningService> {
  const dataSource = createDataSource(config.DATABASE_URL);
  await withRetry(() => dataSource.initialize(), { label: 'Postgres connect', attempts: 10, delayMs: 2000, logger });
  const migrations = await dataSource.runMigrations();
  logger.info({ applied: migrations.map((m) => m.name) }, 'Migrations done');

  const uow = new TypeOrmUnitOfWork(dataSource);
  const fakePsp = new FakePspProvider(dataSource);
  const psp = new ResilientPaymentProvider(
    fakePsp,
    { timeoutMs: config.PSP_TIMEOUT_MS, failureThreshold: config.PSP_CIRCUIT_FAILURE_THRESHOLD, openMs: config.PSP_CIRCUIT_OPEN_MS },
    logger,
  );

  const kafka = createKafka('payment-service', config.KAFKA_BROKERS, logger);
  const producer = await createProducer(kafka);
  const dlq = new KafkaDeadLetterQueue(kafka, producer, logger);
  const retries = new KafkaRetryScheduler(producer, config.PSP_RETRY_DELAYS_MS);

  const commandHandler = new PaymentCommandHandler(
    new CreatePayment(uow, psp, logger),
    new ReconcilePayment(uow, psp, logger),
    new RefundPayment(uow, psp, logger),
    retries,
    dlq,
    logger,
  );

  const controller = new PaymentController(
    new HandlePspWebhook(uow, psp.name, logger),
    new GetPaymentByBooking(uow),
    config.PSP_WEBHOOK_SECRET,
    fakePsp,
    new MockPspSimulator(dataSource, config.PSP_WEBHOOK_URL, config.PSP_WEBHOOK_SECRET, logger),
  );
  const app = createApp(logger, controller, new AdminController(dlq, psp), config.PSP_MODE === 'mock');
  const server = app.listen(config.PORT, () => logger.info({ port: config.PORT }, 'payment-service started'));

  const consumer = await startConsumer({
    kafka,
    groupId: 'payment-service',
    topics: [Topics.PaymentCommands],
    logger,
    partitionsConsumedConcurrently: config.KAFKA_PARTITIONS_CONCURRENCY,
    handle: (envelope) => commandHandler.handle(envelope, 0),
  });
  const retryConsumer = await startRetryConsumer({ kafka, logger, handle: (envelope, retriesDone) => commandHandler.handle(envelope, retriesDone) });

  const reconcile = new ReconcileStuckPayments(uow, psp, config.RECONCILIATION_STUCK_MINUTES, logger);
  const jobs = [
    startPeriodicJob('reconcile-stuck-payments', config.RECONCILIATION_INTERVAL_MS, async () => void (await reconcile.execute()), logger),
    startOutboxCleanup(dataSource, logger, config.OUTBOX_RETENTION_MINUTES),
  ];

  return {
    server,
    async stop() {
      jobs.forEach((job) => job.stop());
      await consumer.disconnect();
      await retryConsumer.disconnect();
      await producer.disconnect();
      await new Promise((resolve) => server.close(resolve));
      await dataSource.destroy();
    },
  };
}

if (require.main === module) {
  const logger = createLogger('payment-service');
  startPaymentService(loadConfig(), logger)
    .then((service) => {
      process.on('SIGTERM', async () => {
        logger.info('SIGTERM received, shutting down');
        await service.stop();
        process.exit(0);
      });
    })
    .catch((err) => {
      console.error('payment-service failed to start', err);
      process.exit(1);
    });
}
