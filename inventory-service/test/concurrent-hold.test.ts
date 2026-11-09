import { randomUUID } from 'crypto';
import Redis from 'ioredis';
import { PostgreSqlContainer, StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { StartedTestContainer } from 'testcontainers';
import { DataSource } from 'typeorm';
import { createLogger } from '@pet/common';
import { startRedis } from '@pet/testing';
import { SeatCommands } from '../src/application/seat-commands';
import { createDataSource } from '../src/infrastructure/database/data-source';
import { ensureSeatPartitions } from '../src/infrastructure/database/seat-partitions';
import { TypeOrmUnitOfWork } from '../src/infrastructure/database/typeorm-unit-of-work';
import { RedisSeatGate } from '../src/infrastructure/redis-seat-gate';

describe('concurrent hold', () => {
  let postgres: StartedPostgreSqlContainer;
  let redisContainer: StartedTestContainer;
  let redis: Redis;
  let dataSource: DataSource;
  let seatCommands: SeatCommands;
  let gate: RedisSeatGate;
  const logger = createLogger('inventory-test');
  const departure = new Date(Date.now() + 2 * 86_400_000);
  const day = departure.toISOString().slice(0, 10);

  async function createFlight(rows: number): Promise<string> {
    const flightId = randomUUID();
    await dataSource.query(`INSERT INTO inventory_flights (flight_id, status, departure_at) VALUES ($1, 'SCHEDULED', $2)`, [flightId, departure]);
    for (let row = 1; row <= rows; row++) {
      for (const letter of 'ABCDEF') {
        await dataSource.query(
          `INSERT INTO flight_seats (flight_id, departure_date, seat_no, fare_class, price_amount, price_currency, status)
           VALUES ($1, $2, $3, 'ECONOMY', 12000, 'USD', 'AVAILABLE')`,
          [flightId, day, `${row}${letter}`],
        );
      }
    }
    await gate.set(flightId, 'ECONOMY', rows * 6);
    return flightId;
  }

  beforeAll(async () => {
    process.env.LOG_LEVEL = 'warn';
    postgres = await new PostgreSqlContainer('postgres:16-alpine').start();
    const started = await startRedis();
    redisContainer = started.container;
    redis = new Redis(started.url);
    gate = new RedisSeatGate(redis, logger);

    dataSource = createDataSource(postgres.getConnectionUri(), 60);
    await dataSource.initialize();
    await dataSource.runMigrations();
    await ensureSeatPartitions(dataSource, logger);
    seatCommands = new SeatCommands(new TypeOrmUnitOfWork(dataSource), gate, 600);
  });

  afterAll(async () => {
    redis?.disconnect();
    await dataSource?.destroy();
    await redisContainer?.stop();
    await postgres?.stop();
  });

  it('gives one specific seat to exactly one of 50 parallel bookings', async () => {
    const flightId = await createFlight(1);
    const bookingIds = Array.from({ length: 50 }, () => randomUUID());

    const results = await Promise.all(bookingIds.map((bookingId) => seatCommands.hold({ bookingId, flightId, fareClass: 'ECONOMY', seatNo: '1A' })));

    expect(results.filter((r) => r?.ok)).toHaveLength(1);
    const [seat] = await dataSource.query(`SELECT status, held_by FROM flight_seats WHERE flight_id = $1 AND seat_no = '1A'`, [flightId]);
    expect(seat.status).toBe('HELD');
    expect(seat.held_by).toBe(bookingIds[results.findIndex((r) => r?.ok)]);
    expect(await redis.get(`inventory:seats:${flightId}:ECONOMY`)).toBe('5');
  });

  it('sells exactly 180 seats to 300 parallel "any seat" bookings, each seat once', async () => {
    const flightId = await createFlight(30);
    const results = await Promise.all(
      Array.from({ length: 300 }, () => seatCommands.hold({ bookingId: randomUUID(), flightId, fareClass: 'ECONOMY' })),
    );

    const winners = results.filter((r) => r?.ok);
    expect(winners).toHaveLength(180);
    expect(new Set(winners.map((r) => (r!.ok ? r!.seat.seatNo : ''))).size).toBe(180);
    const [{ held, holders }] = await dataSource.query(
      `SELECT count(*)::int AS held, count(DISTINCT held_by)::int AS holders FROM flight_seats WHERE flight_id = $1 AND status = 'HELD'`,
      [flightId],
    );
    expect({ held, holders }).toEqual({ held: 180, holders: 180 });
    expect(await redis.get(`inventory:seats:${flightId}:ECONOMY`)).toBe('0');
  });

  it('treats an expired hold as free right in the UPDATE condition', async () => {
    const flightId = await createFlight(1);
    expect((await seatCommands.hold({ bookingId: randomUUID(), flightId, fareClass: 'ECONOMY', seatNo: '1A' }))?.ok).toBe(true);
    await dataSource.query(`UPDATE flight_seats SET hold_expires_at = now() - interval '1 minute' WHERE flight_id = $1`, [flightId]);
    await gate.set(flightId, 'ECONOMY', 6);
    expect((await seatCommands.hold({ bookingId: randomUUID(), flightId, fareClass: 'ECONOMY', seatNo: '1A' }))?.ok).toBe(true);
  });

  it('reclaims a free seat for a late payment and refuses a taken one', async () => {
    const flightId = await createFlight(1);
    const late = randomUUID();
    expect(await seatCommands.reclaim({ bookingId: late, flightId, seatNo: '1A' })).toBe(true);
    const [sold] = await dataSource.query(`SELECT status, held_by FROM flight_seats WHERE flight_id = $1 AND seat_no = '1A'`, [flightId]);
    expect(sold).toEqual({ status: 'SOLD', held_by: late });

    await seatCommands.hold({ bookingId: randomUUID(), flightId, fareClass: 'ECONOMY', seatNo: '1B' });
    expect(await seatCommands.reclaim({ bookingId: randomUUID(), flightId, seatNo: '1B' })).toBe(false);
  });
});
