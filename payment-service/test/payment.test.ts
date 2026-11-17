import { randomUUID } from 'crypto';
import { AddressInfo } from 'net';
import { PostgreSqlContainer, StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { Consumer, Kafka, logLevel, Producer } from 'kafkajs';
import { StartedTestContainer } from 'testcontainers';
import { DataSource } from 'typeorm';
import { createEnvelope, createLogger, EventEnvelope, Topics } from '@pet/common';
import { startKafka, waitFor } from '@pet/testing';
import { loadConfig } from '../src/infrastructure/config';
import { createDataSource } from '../src/infrastructure/database/data-source';
import { RunningService, startPaymentService } from '../src/main';

describe('payment-service', () => {
  let postgres: StartedPostgreSqlContainer;
  let kafka: StartedTestContainer;
  let service: RunningService;
  let producer: Producer;
  let dlqConsumer: Consumer;
  let db: DataSource;
  let baseUrl: string;
  const dlq: { envelope: EventEnvelope; attempts: string }[] = [];

  beforeAll(async () => {
    process.env.LOG_LEVEL = 'warn';
    postgres = await new PostgreSqlContainer('postgres:16-alpine').start();
    const started = await startKafka(Object.values(Topics));
    kafka = started.container;

    const port = 30000 + Math.floor(Math.random() * 10000);
    const config = loadConfig({
      PORT: String(port),
      DATABASE_URL: postgres.getConnectionUri(),
      KAFKA_BROKERS: started.brokers.join(','),
      PSP_WEBHOOK_SECRET: 'test-webhook-secret-123',
      PSP_WEBHOOK_URL: `http://localhost:${port}/webhooks/psp`,
      PSP_RETRY_DELAYS_MS: '300,300,300',
      PSP_CIRCUIT_FAILURE_THRESHOLD: '100',
    });
    service = await startPaymentService(config, createLogger('payment-test'));
    baseUrl = `http://localhost:${(service.server.address() as AddressInfo).port}`;

    const client = new Kafka({ clientId: 'test', brokers: started.brokers, logLevel: logLevel.NOTHING });
    producer = client.producer();
    await producer.connect();
    dlqConsumer = client.consumer({ groupId: 'test-dlq-reader' });
    await dlqConsumer.connect();
    await dlqConsumer.subscribe({ topic: Topics.PaymentCommandsDlq, fromBeginning: true });
    await dlqConsumer.run({
      eachMessage: async ({ message }) => {
        dlq.push({ envelope: JSON.parse(message.value!.toString()), attempts: message.headers!['dlq-attempts']!.toString() });
      },
    });

    db = createDataSource(postgres.getConnectionUri());
    await db.initialize();
  });

  afterAll(async () => {
    await dlqConsumer?.disconnect();
    await producer?.disconnect();
    await service?.stop();
    await db?.destroy();
    await kafka?.stop();
    await postgres?.stop();
  });

  async function sendCreatePayment(bookingId: string) {
    const command = createEnvelope({
      type: 'CreatePayment',
      aggregateId: bookingId,
      payload: { bookingId, userId: 'user-1', amount: 12000, currency: 'USD' },
    });
    await producer.send({ topic: Topics.PaymentCommands, messages: [{ key: bookingId, value: JSON.stringify(command) }] });
    return command;
  }

  const post = (path: string, body: object) =>
    fetch(`${baseUrl}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

  it('6. processes a duplicate webhook only once', async () => {
    const bookingId = randomUUID();
    await sendCreatePayment(bookingId);
    const [payment] = await waitFor(async () => {
      const rows = await db.query(`SELECT id, provider_session_id FROM payments WHERE booking_id = $1 AND status = 'PROCESSING'`, [bookingId]);
      return rows.length ? rows : null;
    });

    for (let i = 0; i < 2; i++) {
      await post('/mock-psp/simulate', { sessionId: payment.provider_session_id, outcome: 'success', delaySeconds: 0, eventId: 'evt_duplicate' });
    }
    await waitFor(async () => (await db.query(`SELECT 1 FROM payments WHERE id = $1 AND status = 'SUCCEEDED'`, [payment.id])).length > 0);
    await new Promise((resolve) => setTimeout(resolve, 1000));

    const [{ n: webhooks }] = await db.query(`SELECT count(*)::int AS n FROM psp_webhook_events WHERE provider_event_id = 'evt_duplicate'`);
    const [{ n: events }] = await db.query(`SELECT count(*)::int AS n FROM outbox WHERE correlation_id = $1 AND event_type = 'PaymentSucceeded'`, [bookingId]);
    expect(webhooks).toBe(1);
    expect(events).toBe(1);
  });

  it('8. retries through retry topics and sends the command to DLQ after all attempts', async () => {
    await post('/mock-psp/outage', { enabled: true });
    const bookingId = randomUUID();
    const command = await sendCreatePayment(bookingId);

    const dead = await waitFor(async () => dlq.find((m) => m.envelope.id === command.id), 30000);
    expect(dead.attempts).toBe('4');

    await waitFor(async () => {
      const rows = await db.query(`SELECT payload FROM outbox WHERE correlation_id = $1 AND event_type = 'PaymentFailed'`, [bookingId]);
      return rows.length === 1 && rows[0].payload.payload.reason === 'PSP_UNAVAILABLE';
    });
    await post('/mock-psp/outage', { enabled: false });
  });
});
