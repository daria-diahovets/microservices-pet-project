import { Consumer, Kafka, logLevel, Partitioners, Producer } from 'kafkajs';
import { EventEnvelope } from './events';
import { Logger } from './logger';

export function createKafka(clientId: string, brokers: string[], logger: Logger): Kafka {
  return new Kafka({
    clientId,
    brokers,
    retry: { initialRetryTime: 300, retries: 10 },
    logLevel: logLevel.WARN,
    logCreator: () => ({ level, log }) => {
      const { message, ...extra } = log;
      if (level === logLevel.ERROR) logger.error({ kafka: extra }, message);
      else if (level === logLevel.WARN) logger.warn({ kafka: extra }, message);
      else logger.info({ kafka: extra }, message);
    },
  });
}

export async function createProducer(kafka: Kafka): Promise<Producer> {
  const producer = kafka.producer({
    idempotent: true,
    maxInFlightRequests: 1,
    createPartitioner: Partitioners.DefaultPartitioner,
  });
  await producer.connect();
  return producer;
}

export async function publish(
  producer: Producer,
  topic: string,
  key: string,
  envelope: EventEnvelope,
  headers: Record<string, string> = {},
): Promise<void> {
  await producer.send({
    topic,
    acks: -1,
    messages: [{ key, value: JSON.stringify(envelope), headers: { 'event-type': envelope.type, ...headers } }],
  });
}

export interface StartConsumerParams {
  kafka: Kafka;
  groupId: string;
  topics: string[];
  logger: Logger;
  handle: (envelope: EventEnvelope, topic: string) => Promise<void>;
  partitionsConsumedConcurrently?: number;
}

export async function startConsumer(params: StartConsumerParams): Promise<Consumer> {
  const consumer = params.kafka.consumer({ groupId: params.groupId, sessionTimeout: 10_000, heartbeatInterval: 3_000 });
  await consumer.connect();
  await consumer.subscribe({ topics: params.topics, fromBeginning: true });

  await consumer.run({
    autoCommit: false,
    partitionsConsumedConcurrently: params.partitionsConsumedConcurrently ?? 3,
    eachMessage: async ({ topic, partition, message }) => {
      if (message.value) {
        const envelope = JSON.parse(message.value.toString()) as EventEnvelope;
        params.logger.debug({ topic, partition, type: envelope.type, id: envelope.id }, 'Message received');
        await params.handle(envelope, topic);
      }
      await consumer.commitOffsets([{ topic, partition, offset: (BigInt(message.offset) + 1n).toString() }]);
    },
  });

  return consumer;
}
