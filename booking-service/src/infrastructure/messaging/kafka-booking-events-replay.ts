import { Kafka } from 'kafkajs';
import { EventEnvelope, Logger, Topics } from '@pet/common';
import { BookingSnapshot } from '../../application/booking-snapshot';
import { BookingEventsReplay } from '../../application/ports';

export class KafkaBookingEventsReplay implements BookingEventsReplay {
  constructor(
    private readonly kafka: Kafka,
    private readonly logger: Logger,
  ) {}

  async replayAll(handle: (snapshot: BookingSnapshot) => Promise<void>): Promise<number> {
    const admin = this.kafka.admin();
    await admin.connect();
    const ends = await admin.fetchTopicOffsets(Topics.BookingEvents);
    const remaining = new Map(ends.filter((p) => Number(p.high) > 0).map((p) => [p.partition, BigInt(p.high)]));

    const groupId = `booking-view-rebuild-${Date.now()}`;
    const consumer = this.kafka.consumer({ groupId });
    let count = 0;

    if (remaining.size > 0) {
      await consumer.connect();
      await consumer.subscribe({ topics: [Topics.BookingEvents], fromBeginning: true });

      await new Promise<void>((resolve, reject) => {
        consumer
          .run({
            eachMessage: async ({ partition, message }) => {
              if (message.value) {
                await handle((JSON.parse(message.value.toString()) as EventEnvelope<BookingSnapshot>).payload);
                count++;
              }
              if (BigInt(message.offset) + 1n >= (remaining.get(partition) ?? 0n)) remaining.delete(partition);
              if (remaining.size === 0) resolve();
            },
          })
          .catch(reject);
      });
      await consumer.disconnect();
    }

    await admin.deleteGroups([groupId]).catch(() => undefined);
    await admin.disconnect();
    this.logger.info({ count }, 'booking.events replayed');
    return count;
  }
}
