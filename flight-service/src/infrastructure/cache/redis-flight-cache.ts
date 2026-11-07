import Redis from 'ioredis';
import { Logger } from '@pet/common';
import { FlightView } from '../../application/flight-view';
import { FlightCache } from '../../application/ports';

const KEY_PREFIX = 'flight:cache:';

export class RedisFlightCache implements FlightCache {
  constructor(
    private readonly redis: Redis,
    private readonly ttlSeconds: number,
    private readonly logger: Logger,
  ) {}

  async get(flightId: string): Promise<FlightView | null> {
    try {
      const value = await this.redis.get(KEY_PREFIX + flightId);
      return value ? (JSON.parse(value) as FlightView) : null;
    } catch (err) {
      this.logger.warn({ err, flightId }, 'Flight cache read failed');
      return null;
    }
  }

  async set(view: FlightView): Promise<void> {
    try {
      await this.redis.set(KEY_PREFIX + view.id, JSON.stringify(view), 'EX', this.ttlSeconds);
    } catch (err) {
      this.logger.warn({ err, flightId: view.id }, 'Flight cache write failed');
    }
  }

  async delete(flightId: string): Promise<void> {
    try {
      await this.redis.del(KEY_PREFIX + flightId);
    } catch (err) {
      this.logger.warn({ err, flightId }, 'Flight cache delete failed');
    }
  }
}
