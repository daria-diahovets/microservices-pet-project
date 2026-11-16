import { Consumer, Kafka } from 'kafkajs';
import { EventEnvelope, Logger } from '@pet/common';
import { RETRY_NOT_BEFORE_HEADER, RETRY_NUMBER_HEADER, RETRY_TOPICS } from './kafka-retry-scheduler';

export interface StartRetryConsumerParams {
  kafka: Kafka;
  logger: Logger;
  handle: (envelope: EventEnvelope, retriesDone: number) => Promise<void>;
}

export async function startRetryConsumer(params: StartRetryConsumerParams): Promise<Consumer> {
  const consumer = params.kafka.consumer({ groupId: 'payment-service-retry' });
  await consumer.connect();
  await consumer.subscribe({ topics: RETRY_TOPICS, fromBeginning: true });

  await consumer.run({
    autoCommit: false,
    partitionsConsumedConcurrently: 3,
    eachMessage: async ({ topic, partition, message, pause }) => {
      const notBefore = Number(message.headers?.[RETRY_NOT_BEFORE_HEADER]?.toString() ?? 0);
      const wait = notBefore - Date.now();
      if (wait > 0) {
        const resume = pause();
        setTimeout(resume, wait);
        consumer.seek({ topic, partition, offset: message.offset });
        return;
      }

      if (message.value) {
        const envelope = JSON.parse(message.value.toString()) as EventEnvelope;
        const retriesDone = Number(message.headers?.[RETRY_NUMBER_HEADER]?.toString() ?? 0);
        params.logger.info({ type: envelope.type, bookingId: envelope.aggregateId, retry: retriesDone }, 'Retrying command');
        await params.handle(envelope, retriesDone);
      }
      await consumer.commitOffsets([{ topic, partition, offset: (BigInt(message.offset) + 1n).toString() }]);
    },
  });
  return consumer;
}
