import { Producer } from 'kafkajs';
import { EventEnvelope, publish, Topics } from '@pet/common';
import { RetryScheduler } from '../../application/ports';

export const RETRY_TOPICS = [Topics.PaymentCommandsRetry5s, Topics.PaymentCommandsRetry30s, Topics.PaymentCommandsRetry5m];

export const RETRY_NUMBER_HEADER = 'retry-number';
export const RETRY_NOT_BEFORE_HEADER = 'retry-not-before';

export class KafkaRetryScheduler implements RetryScheduler {
  readonly maxRetries = RETRY_TOPICS.length;

  constructor(
    private readonly producer: Producer,
    private readonly delaysMs: number[],
  ) {}

  async schedule(envelope: EventEnvelope, retryNumber: number): Promise<void> {
    const delay = this.delaysMs[retryNumber - 1];
    const jitter = Math.random() * delay * 0.2;
    await publish(this.producer, RETRY_TOPICS[retryNumber - 1], envelope.aggregateId, envelope, {
      [RETRY_NUMBER_HEADER]: String(retryNumber),
      [RETRY_NOT_BEFORE_HEADER]: String(Math.round(Date.now() + delay + jitter)),
    });
  }
}
