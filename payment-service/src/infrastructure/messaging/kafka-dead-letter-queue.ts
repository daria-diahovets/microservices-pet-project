import { randomUUID } from 'crypto';
import { Kafka, Producer } from 'kafkajs';
import { EventEnvelope, Logger, publish, Topics } from '@pet/common';
import { DeadLetterQueue } from '../../application/ports';

const REPLAY_GROUP = 'payment-dlq-replayer';

export class KafkaDeadLetterQueue implements DeadLetterQueue {
  constructor(
    private readonly kafka: Kafka,
    private readonly producer: Producer,
    private readonly logger: Logger,
  ) {}

  async send(envelope: EventEnvelope, error: unknown, attempts: number): Promise<void> {
    await publish(this.producer, Topics.PaymentCommandsDlq, envelope.aggregateId, envelope, {
      'dlq-error': error instanceof Error ? error.message : String(error),
      'dlq-attempts': String(attempts),
      'dlq-failed-at': new Date().toISOString(),
    });
  }

  async replay(): Promise<number> {
    const admin = this.kafka.admin();
    await admin.connect();
    const ends = await admin.fetchTopicOffsets(Topics.PaymentCommandsDlq);
    const committed = await admin.fetchOffsets({ groupId: REPLAY_GROUP, topics: [Topics.PaymentCommandsDlq] });
    await admin.disconnect();

    const remaining = new Map<number, bigint>();
    for (const end of ends) {
      const done = committed[0]?.partitions.find((p) => p.partition === end.partition)?.offset ?? '-1';
      const from = BigInt(done === '-1' ? end.low : done);
      if (BigInt(end.high) > from) remaining.set(end.partition, BigInt(end.high));
    }
    if (remaining.size === 0) return 0;

    const consumer = this.kafka.consumer({ groupId: REPLAY_GROUP });
    await consumer.connect();
    await consumer.subscribe({ topics: [Topics.PaymentCommandsDlq], fromBeginning: true });
    let count = 0;

    await new Promise<void>((resolve, reject) => {
      consumer
        .run({
          eachMessage: async ({ partition, message }) => {
            if (message.value) {
              const original = JSON.parse(message.value.toString()) as EventEnvelope;
              const replayed: EventEnvelope = { ...original, id: randomUUID(), occurredAt: new Date().toISOString() };
              await publish(this.producer, Topics.PaymentCommands, original.aggregateId, replayed, { 'replayed-from': original.id });
              count++;
            }
            if (BigInt(message.offset) + 1n >= (remaining.get(partition) ?? 0n)) remaining.delete(partition);
            if (remaining.size === 0) resolve();
          },
        })
        .catch(reject);
    });
    await consumer.disconnect();
    this.logger.info({ count }, 'DLQ replayed into payment.commands');
    return count;
  }
}
