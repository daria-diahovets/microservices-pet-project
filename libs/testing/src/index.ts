import { createServer } from 'net';
import { Kafka, logLevel, Producer } from 'kafkajs';
import { GenericContainer, StartedNetwork, StartedTestContainer, Wait } from 'testcontainers';
import { DataSource } from 'typeorm';
import { startPeriodicJob, PeriodicJob } from '@pet/common';

async function freePort(): Promise<number> {
  return new Promise((resolve) => {
    const server = createServer();
    server.listen(0, () => {
      const port = (server.address() as { port: number }).port;
      server.close(() => resolve(port));
    });
  });
}

export interface StartedKafka {
  container: StartedTestContainer;
  brokers: string[];
}

export async function startKafka(topics: string[], network?: StartedNetwork): Promise<StartedKafka> {
  const port = await freePort();
  const internalHost = network ? 'kafka' : 'localhost';
  let builder = new GenericContainer('apache/kafka:3.9.1')
    .withExposedPorts({ container: 9094, host: port })
    .withEnvironment({
      KAFKA_NODE_ID: '1',
      KAFKA_PROCESS_ROLES: 'broker,controller',
      KAFKA_CONTROLLER_QUORUM_VOTERS: '1@localhost:9093',
      KAFKA_LISTENERS: 'INTERNAL://:9092,CONTROLLER://:9093,EXTERNAL://:9094',
      KAFKA_ADVERTISED_LISTENERS: `INTERNAL://${internalHost}:9092,EXTERNAL://localhost:${port}`,
      KAFKA_LISTENER_SECURITY_PROTOCOL_MAP: 'INTERNAL:PLAINTEXT,CONTROLLER:PLAINTEXT,EXTERNAL:PLAINTEXT',
      KAFKA_CONTROLLER_LISTENER_NAMES: 'CONTROLLER',
      KAFKA_INTER_BROKER_LISTENER_NAME: 'INTERNAL',
      KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR: '1',
      KAFKA_TRANSACTION_STATE_LOG_REPLICATION_FACTOR: '1',
      KAFKA_TRANSACTION_STATE_LOG_MIN_ISR: '1',
      KAFKA_GROUP_INITIAL_REBALANCE_DELAY_MS: '0',
    })
    .withWaitStrategy(Wait.forLogMessage(/Kafka Server started/));
  if (network) builder = builder.withNetwork(network).withNetworkAliases('kafka');
  const container = await builder.start();

  const brokers = [`localhost:${port}`];
  const admin = new Kafka({ clientId: 'test-admin', brokers, logLevel: logLevel.NOTHING }).admin();
  await admin.connect();
  await admin.createTopics({ topics: topics.map((topic) => ({ topic, numPartitions: 3 })), waitForLeaders: true });
  await admin.disconnect();
  return { container, brokers };
}

export async function startRedis(): Promise<{ container: StartedTestContainer; url: string }> {
  const container = await new GenericContainer('redis:7-alpine').withExposedPorts(6379).withWaitStrategy(Wait.forLogMessage(/Ready to accept connections/)).start();
  return { container, url: `redis://localhost:${container.getMappedPort(6379)}` };
}

export async function startElasticsearch(): Promise<{ container: StartedTestContainer; url: string }> {
  const container = await new GenericContainer('docker.elastic.co/elasticsearch/elasticsearch:8.15.3')
    .withEnvironment({ 'discovery.type': 'single-node', 'xpack.security.enabled': 'false', ES_JAVA_OPTS: '-Xms512m -Xmx512m' })
    .withExposedPorts(9200)
    .withWaitStrategy(Wait.forHttp('/_cluster/health?wait_for_status=yellow', 9200).forStatusCode(200))
    .withStartupTimeout(180_000)
    .start();
  return { container, url: `http://localhost:${container.getMappedPort(9200)}` };
}

export async function waitFor<T>(check: () => Promise<T | null | undefined | false>, timeoutMs = 30000): Promise<T> {
  const started = Date.now();
  for (;;) {
    const value = await check();
    if (value) return value;
    if (Date.now() - started > timeoutMs) throw new Error('waitFor: timeout');
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
}

export function startTestOutboxPublisher(dataSource: DataSource, producer: Producer): PeriodicJob {
  const silent = { error() {}, warn() {}, info() {}, debug() {} } as never;
  return startPeriodicJob(
    'test-outbox-publisher',
    100,
    async () => {
      await dataSource.transaction(async (manager) => {
        const rows: { id: string; topic: string; aggregate_id: string; payload: unknown }[] = await manager.query(
          `SELECT id, topic, aggregate_id, payload FROM outbox WHERE published_at IS NULL ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 100`,
        );
        for (const row of rows) {
          await producer.send({ topic: row.topic, messages: [{ key: row.aggregate_id, value: JSON.stringify(row.payload) }] });
        }
        if (rows.length) await manager.query(`UPDATE outbox SET published_at = now() WHERE id = ANY($1)`, [rows.map((r) => r.id)]);
      });
    },
    silent,
  );
}
