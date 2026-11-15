import { randomUUID } from 'crypto';
import { Server } from 'http';
import { AddressInfo } from 'net';
import express from 'express';
import { PostgreSqlContainer, StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { Consumer, Kafka, logLevel, Producer } from 'kafkajs';
import { StartedTestContainer } from 'testcontainers';
import { DataSource } from 'typeorm';
import { createEnvelope, createLogger, EventEnvelope, PeriodicJob, Topics } from '@pet/common';
import { startKafka, startTestOutboxPublisher, waitFor } from '@pet/testing';
import { loadConfig } from '../src/infrastructure/config';
import { createDataSource } from '../src/infrastructure/database/data-source';
import { RunningService, startBookingService } from '../src/main';

describe('booking saga', () => {
  let postgres: StartedPostgreSqlContainer;
  let kafka: StartedTestContainer;
  let service: RunningService;
  let flightStub: Server;
  let producer: Producer;
  let fakeServices: Consumer;
  let outboxPublisher: PeriodicJob;
  let db: DataSource;
  let baseUrl: string;
  const flightId = randomUUID();
  const commands = new Map<string, string[]>();

  beforeAll(async () => {
    process.env.LOG_LEVEL = 'warn';
    postgres = await new PostgreSqlContainer('postgres:16-alpine').start();
    const started = await startKafka(Object.values(Topics));
    kafka = started.container;

    const stub = express();
    stub.get('/flights/:id', (_req, res) => {
      res.json({
        flight: {
          id: flightId,
          flightNumber: 'BA0001',
          origin: { code: 'LHR' },
          destination: { code: 'CDG' },
          departureAt: new Date(Date.now() + 86_400_000).toISOString(),
          status: 'SCHEDULED',
          cabins: [{ fareClass: 'ECONOMY' }],
        },
      });
    });
    flightStub = stub.listen(0);

    const config = loadConfig({
      PORT: '0',
      DATABASE_URL: postgres.getConnectionUri(),
      KAFKA_BROKERS: started.brokers.join(','),
      FLIGHT_SERVICE_URL: `http://localhost:${(flightStub.address() as AddressInfo).port}`,
      PAYMENT_WINDOW_SECONDS: '3',
      MIN_HOLD_LEFT_SECONDS: '1',
      SAGA_TIMEOUT_INTERVAL_MS: '300',
      SAGA_RETRY_DELAY_SECONDS: '2',
    });
    service = await startBookingService(config, createLogger('booking-test'));
    baseUrl = `http://localhost:${(service.server.address() as AddressInfo).port}`;

    const client = new Kafka({ clientId: 'fake-services', brokers: started.brokers, logLevel: logLevel.NOTHING });
    producer = client.producer();
    await producer.connect();

    db = createDataSource(postgres.getConnectionUri());
    await db.initialize();
    outboxPublisher = startTestOutboxPublisher(db, producer);

    fakeServices = client.consumer({ groupId: 'fake-services' });
    await fakeServices.connect();
    await fakeServices.subscribe({ topics: [Topics.InventoryCommands, Topics.PaymentCommands], fromBeginning: true });
    await fakeServices.run({
      eachMessage: async ({ message }) => {
        const command = JSON.parse(message.value!.toString()) as EventEnvelope<Record<string, string>>;
        const list = commands.get(command.payload.bookingId) ?? [];
        commands.set(command.payload.bookingId, [...list, command.type]);
        await answer(command);
      },
    });
  });

  afterAll(async () => {
    outboxPublisher?.stop();
    await fakeServices?.disconnect();
    await producer?.disconnect();
    await service?.stop();
    await db?.destroy();
    flightStub?.close();
    await kafka?.stop();
    await postgres?.stop();
  });

  const seatOf = new Map<string, string>();

  async function reply(topic: string, type: string, bookingId: string, payload: object) {
    const envelope = createEnvelope({ type, aggregateId: bookingId, correlationId: bookingId, payload: { bookingId, flightId, ...payload } });
    await producer.send({ topic, messages: [{ key: bookingId, value: JSON.stringify(envelope) }] });
  }

  async function answer(command: EventEnvelope<Record<string, string>>) {
    const { bookingId, seatNo } = command.payload;
    const scenario = seatOf.get(bookingId) ?? seatNo;
    switch (command.type) {
      case 'HoldSeat':
        seatOf.set(bookingId, seatNo);
        return reply(Topics.InventoryEvents, 'SeatHeld', bookingId, {
          seatNo,
          fareClass: 'ECONOMY',
          price: { amount: 12000, currency: 'USD' },
          holdExpiresAt: new Date(Date.now() + 600_000).toISOString(),
        });
      case 'ExtendHold':
        return reply(Topics.InventoryEvents, 'SeatHoldExtended', bookingId, { seatNo, holdExpiresAt: command.payload.holdExpiresAt });
      case 'CreatePayment':
        if (scenario === '1A') {
          const paymentId = randomUUID();
          await reply(Topics.PaymentEvents, 'PaymentSessionCreated', bookingId, { paymentId, sessionId: 'sess_test' });
          return reply(Topics.PaymentEvents, 'PaymentSucceeded', bookingId, { paymentId });
        }
        if (scenario === '2A') return reply(Topics.PaymentEvents, 'PaymentFailed', bookingId, { reason: 'PSP_DECLINED' });
        return;
      case 'CheckPaymentStatus':
        return reply(Topics.PaymentEvents, 'PaymentFailed', bookingId, { reason: 'PAYMENT_TIMEOUT' });
      case 'ConfirmSeat':
        return reply(Topics.InventoryEvents, 'SeatConfirmed', bookingId, { seatNo });
      case 'ReclaimSeat':
        return reply(Topics.InventoryEvents, scenario === '3A' ? 'SeatReclaimed' : 'SeatReclaimFailed', bookingId, { seatNo });
      case 'RefundPayment':
        return reply(Topics.PaymentEvents, 'PaymentRefunded', bookingId, {});
    }
  }

  const headers = (userId: string) => ({ 'x-user-id': userId, 'x-user-role': 'USER', 'x-user-email': 'user@test.com', 'content-type': 'application/json' });

  async function createBooking(userId: string, seatNo: string, key = randomUUID()) {
    const res = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: { ...headers(userId), 'idempotency-key': key },
      body: JSON.stringify({ flightId, fareClass: 'ECONOMY', seatNo, passengerName: 'Daria Test' }),
    });
    return { status: res.status, booking: ((await res.json()) as { booking: { bookingId: string } }).booking };
  }

  async function status(userId: string, id: string): Promise<{ status: string; failureReason: string | null }> {
    const res = await fetch(`${baseUrl}/bookings/${id}`, { headers: headers(userId) });
    return ((await res.json()) as { booking: { status: string; failureReason: string | null } }).booking;
  }

  const until = (userId: string, id: string, expected: string, timeoutMs = 30000) =>
    waitFor(async () => (await status(userId, id)).status === expected, timeoutMs);

  async function pay(userId: string, id: string) {
    await until(userId, id, 'SEAT_HELD');
    const res = await fetch(`${baseUrl}/bookings/${id}/pay`, { method: 'POST', headers: { ...headers(userId), 'idempotency-key': randomUUID() } });
    expect(res.status).toBe(202);
  }

  it('2. idempotency: the same Idempotency-Key creates one booking even for parallel requests', async () => {
    const userId = 'user-idempotency';
    const key = randomUUID();
    const results = await Promise.all(Array.from({ length: 5 }, () => createBooking(userId, '9F', key)));

    expect(new Set(results.map((r) => r.booking.bookingId)).size).toBe(1);
    const [{ n }] = await db.query(`SELECT count(*)::int AS n FROM bookings WHERE user_id = $1`, [userId]);
    expect(n).toBe(1);
  });

  it('3. happy path: PENDING -> SEAT_HELD -> PAYMENT_PENDING -> PAID -> CONFIRMED', async () => {
    const { status: code, booking } = await createBooking('user-1', '1A');
    expect(code).toBe(202);
    await pay('user-1', booking.bookingId);
    await until('user-1', booking.bookingId, 'CONFIRMED');
    expect(commands.get(booking.bookingId)).toEqual(['HoldSeat', 'ExtendHold', 'CreatePayment', 'ConfirmSeat']);

    await waitFor(async () => {
      const res = await fetch(`${baseUrl}/bookings`, { headers: headers('user-1') });
      const { bookings } = (await res.json()) as { bookings: { status: string }[] };
      return bookings[0]?.status === 'CONFIRMED';
    });
  });

  it('4. payment failed: booking PAYMENT_FAILED and the seat is released', async () => {
    const { booking } = await createBooking('user-2', '2A');
    await pay('user-2', booking.bookingId);
    await until('user-2', booking.bookingId, 'PAYMENT_FAILED');
    await waitFor(async () => commands.get(booking.bookingId)?.includes('ReleaseSeat'));
  });

  it('5a. late payment, seat still free: the seat is reclaimed and the booking is CONFIRMED', async () => {
    const { booking } = await createBooking('user-3', '3A');
    await pay('user-3', booking.bookingId);
    await until('user-3', booking.bookingId, 'PAYMENT_FAILED');

    await reply(Topics.PaymentEvents, 'PaymentSucceeded', booking.bookingId, { paymentId: randomUUID() });
    await until('user-3', booking.bookingId, 'CONFIRMED');
    expect(commands.get(booking.bookingId)).toContain('ReclaimSeat');
  });

  it('5b. late payment, seat already taken: automatic refund, booking REFUNDED', async () => {
    const { booking } = await createBooking('user-4', '3B');
    await pay('user-4', booking.bookingId);
    await until('user-4', booking.bookingId, 'PAYMENT_FAILED');

    await reply(Topics.PaymentEvents, 'PaymentSucceeded', booking.bookingId, { paymentId: randomUUID() });
    await until('user-4', booking.bookingId, 'REFUNDED');
    expect((await status('user-4', booking.bookingId)).failureReason).toBe('SEAT_TAKEN');
    expect(commands.get(booking.bookingId)).toEqual(expect.arrayContaining(['ReclaimSeat', 'RefundPayment']));
  });
});
