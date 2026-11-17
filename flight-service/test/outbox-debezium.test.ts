import { readFileSync } from 'fs';
import { join } from 'path';
import { PostgreSqlContainer, StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { Consumer, Kafka, logLevel } from 'kafkajs';
import { GenericContainer, Network, StartedNetwork, StartedTestContainer, Wait } from 'testcontainers';
import { DataSource } from 'typeorm';
import { EventEnvelope, Topics } from '@pet/common';
import { startKafka, waitFor } from '@pet/testing';
import { CreateFlight, CreateFlightInput } from '../src/application/create-flight';
import { createDataSource } from '../src/infrastructure/database/data-source';
import { TypeOrmUnitOfWork } from '../src/infrastructure/database/typeorm-unit-of-work';

describe('outbox via Debezium', () => {
  let network: StartedNetwork;
  let postgres: StartedPostgreSqlContainer;
  let kafka: StartedTestContainer;
  let connect: StartedTestContainer;
  let consumer: Consumer;
  let connectUrl: string;
  const received: EventEnvelope<{ id: string; flightNumber: string }>[] = [];

  const connectorConfig = () => {
    const file = join(__dirname, '../../infra/debezium/connectors/flight-outbox.json');
    return { ...JSON.parse(readFileSync(file, 'utf8')), 'database.hostname': 'postgres', 'database.user': 'test', 'database.password': 'test', 'database.dbname': 'test' };
  };

  async function connector(method: string, path: string, body?: object) {
    return fetch(`${connectUrl}/connectors/flight-outbox${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  const connectorState = async () => ((await (await connector('GET', '/status')).json()) as { connector: { state: string } }).connector?.state;

  async function newDataSource(): Promise<DataSource> {
    const ds = createDataSource(postgres.getConnectionUri());
    await ds.initialize();
    return ds;
  }

  function flightInput(flightNumber: string): CreateFlightInput {
    const departureAt = new Date(Date.now() + 86_400_000);
    return {
      flightNumber,
      airlineCode: 'LH',
      origin: 'FRA',
      destination: 'LHR',
      departureAt,
      arrivalAt: new Date(departureAt.getTime() + 90 * 60_000),
      cabins: [{ fareClass: 'ECONOMY', firstRow: 1, lastRow: 30, seatLetters: 'ABCDEF', price: { amount: 14000, currency: 'USD' } }],
      amenities: { baggageKg: 23, carryOnKg: 10, mealIncluded: false, wifi: false },
    };
  }

  beforeAll(async () => {
    network = await new Network().start();
    postgres = await new PostgreSqlContainer('postgres:16-alpine')
      .withCommand(['postgres', '-c', 'wal_level=logical'])
      .withNetwork(network)
      .withNetworkAliases('postgres')
      .start();
    const started = await startKafka(Object.values(Topics), network);
    kafka = started.container;

    connect = await new GenericContainer('quay.io/debezium/connect:3.3')
      .withNetwork(network)
      .withEnvironment({
        BOOTSTRAP_SERVERS: 'kafka:9092',
        GROUP_ID: 'debezium-test',
        CONFIG_STORAGE_TOPIC: 'connect-configs',
        OFFSET_STORAGE_TOPIC: 'connect-offsets',
        STATUS_STORAGE_TOPIC: 'connect-status',
        CONNECT_CONFIG_STORAGE_REPLICATION_FACTOR: '1',
        CONNECT_OFFSET_STORAGE_REPLICATION_FACTOR: '1',
        CONNECT_STATUS_STORAGE_REPLICATION_FACTOR: '1',
      })
      .withExposedPorts(8083)
      .withWaitStrategy(Wait.forHttp('/connectors', 8083).forStatusCode(200))
      .withStartupTimeout(180_000)
      .start();
    connectUrl = `http://localhost:${connect.getMappedPort(8083)}`;

    const ds = await newDataSource();
    await ds.runMigrations();
    await ds.query(`INSERT INTO airports VALUES ('FRA', 'Frankfurt', 'Frankfurt', 'Germany', 'Europe/Berlin'), ('LHR', 'Heathrow', 'London', 'United Kingdom', 'Europe/London')`);
    await ds.destroy();

    await connector('PUT', '/config', connectorConfig());
    await waitFor(async () => (await connectorState()) === 'RUNNING', 60000);

    consumer = new Kafka({ clientId: 'test', brokers: started.brokers, logLevel: logLevel.NOTHING }).consumer({ groupId: 'test-reader' });
    await consumer.connect();
    await consumer.subscribe({ topic: Topics.FlightEvents, fromBeginning: true });
    await consumer.run({ eachMessage: async ({ message }) => void received.push(JSON.parse(message.value!.toString())) });
  });

  afterAll(async () => {
    await consumer?.disconnect();
    await connect?.stop();
    await kafka?.stop();
    await postgres?.stop();
    await network?.stop();
  });

  it('publishes the event written to outbox in the same transaction as the flight', async () => {
    const ds = await newDataSource();
    const flight = await new CreateFlight(new TypeOrmUnitOfWork(ds)).execute(flightInput('LH7001'));
    await ds.destroy();

    const event = await waitFor(async () => received.find((e) => e.aggregateId === flight.id), 30000);
    expect(event.type).toBe('FlightCreated');
    expect(event.payload.flightNumber).toBe('LH7001');
  });

  it('still delivers the event if the service crashed and Debezium was down at that moment', async () => {
    await connector('PUT', '/pause');
    await waitFor(async () => (await connectorState()) === 'PAUSED');

    const ds = await newDataSource();
    const flight = await new CreateFlight(new TypeOrmUnitOfWork(ds)).execute(flightInput('LH7002'));
    await ds.destroy();
    await new Promise((resolve) => setTimeout(resolve, 3000));
    expect(received.find((e) => e.aggregateId === flight.id)).toBeUndefined();

    await connector('PUT', '/resume');
    const event = await waitFor(async () => received.find((e) => e.aggregateId === flight.id), 30000);
    expect(event.type).toBe('FlightCreated');
  });
});
