import { randomUUID } from 'crypto';
import { PostgreSqlContainer, StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { Kafka, logLevel, Producer } from 'kafkajs';
import { StartedTestContainer } from 'testcontainers';
import { DataSource } from 'typeorm';
import { createEnvelope, createLogger, EventEnvelope, Topics } from '@pet/common';
import { loadConfig } from '../src/infrastructure/config';
import { createDataSource } from '../src/infrastructure/database/data-source';
import { startKafka, startRedis, waitFor } from '@pet/testing';
import { RunningService, startInventoryService } from '../src/main';

describe('duplicate Kafka messages', () => {
  let postgres: StartedPostgreSqlContainer;
  let kafka: StartedTestContainer;
  let redis: StartedTestContainer;
  let service: RunningService;
  let producer: Producer;
  let db: DataSource;
  let brokers: string[];

  beforeAll(async () => {
    process.env.LOG_LEVEL = 'warn';
    postgres = await new PostgreSqlContainer('postgres:16-alpine').start();
    const started = await startKafka(Object.values(Topics));
    kafka = started.container;
    brokers = started.brokers;
    const startedRedis = await startRedis();
    redis = startedRedis.container;

    const config = loadConfig({
      PORT: '0',
      DATABASE_URL: postgres.getConnectionUri(),
      REDIS_URL: startedRedis.url,
      KAFKA_BROKERS: started.brokers.join(','),
    });
    service = await startInventoryService(config, createLogger('inventory-test'));

    producer = new Kafka({ clientId: 'test', brokers: started.brokers, logLevel: logLevel.NOTHING }).producer();
    await producer.connect();
    db = createDataSource(postgres.getConnectionUri());
    await db.initialize();
  });

  afterAll(async () => {
    await producer?.disconnect();
    await service?.stop();
    await db?.destroy();
    await redis?.stop();
    await kafka?.stop();
    await postgres?.stop();
  });

  async function sendTwice(topic: string, envelope: EventEnvelope, key: string) {
    const message = { key, value: JSON.stringify(envelope) };
    await producer.send({ topic, messages: [message] });
    await producer.send({ topic, messages: [message] });
  }

  it('processes each message once even if it is delivered twice', async () => {
    const flightId = randomUUID();
    const bookingId = randomUUID();

    const flightCreated = createEnvelope({
      type: 'FlightCreated',
      aggregateId: flightId,
      payload: {
        id: flightId,
        departureAt: new Date(Date.now() + 86_400_000).toISOString(),
        status: 'SCHEDULED',
        cabins: [{ fareClass: 'ECONOMY', firstRow: 1, lastRow: 30, seatLetters: 'ABCDEF', price: { amount: 12000, currency: 'USD' } }],
      },
    });
    await sendTwice(Topics.FlightEvents, flightCreated, flightId);

    const holdSeat = createEnvelope({
      type: 'HoldSeat',
      aggregateId: flightId,
      correlationId: bookingId,
      payload: { bookingId, flightId, fareClass: 'ECONOMY', seatNo: '5C' },
    });
    await waitFor(async () => (await db.query(`SELECT count(*)::int AS n FROM flight_seats WHERE flight_id = $1`, [flightId]))[0].n === 180);
    await sendTwice(Topics.InventoryCommands, holdSeat, flightId);

    const admin = new Kafka({ clientId: 'test-admin', brokers, logLevel: logLevel.NOTHING }).admin();
    await admin.connect();
    await waitFor(async () => {
      const offsets = await admin.fetchOffsets({ groupId: 'inventory-service', topics: [Topics.InventoryCommands] });
      return offsets[0].partitions.reduce((sum, p) => sum + Math.max(0, Number(p.offset)), 0) === 2;
    });
    await admin.disconnect();

    const [{ n: seats }] = await db.query(`SELECT count(*)::int AS n FROM flight_seats WHERE flight_id = $1`, [flightId]);
    expect(seats).toBe(180);

    const [seat] = await db.query(`SELECT status, held_by FROM flight_seats WHERE flight_id = $1 AND seat_no = '5C'`, [flightId]);
    expect(seat).toEqual({ status: 'HELD', held_by: bookingId });

    const outbox = await db.query(`SELECT event_type FROM outbox WHERE correlation_id = $1`, [bookingId]);
    expect(outbox).toEqual([{ event_type: 'SeatHeld' }]);

    const inbox = await db.query(`SELECT message_id FROM inbox WHERE message_id = ANY($1)`, [[flightCreated.id, holdSeat.id]]);
    expect(inbox).toHaveLength(2);
  });
});
