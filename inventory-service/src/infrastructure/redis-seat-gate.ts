import Redis from 'ioredis';
import { Logger } from '@pet/common';
import { GateDecision, SeatGate } from '../application/ports';
import { FareClass } from '../domain/flight-seat';

const key = (flightId: string, fareClass: string) => `inventory:seats:${flightId}:${fareClass}`;

const TRY_TAKE = `
local v = redis.call('GET', KEYS[1])
if not v then return -1 end
if tonumber(v) <= 0 then return 0 end
redis.call('DECR', KEYS[1])
return 1`;

const ADJUST = `
local v = redis.call('GET', KEYS[1])
if not v then return -1 end
local n = tonumber(v) + tonumber(ARGV[1])
if n < 0 then n = 0 end
redis.call('SET', KEYS[1], n, 'KEEPTTL')
return n`;

const COUNTER_TTL_SECONDS = 24 * 60 * 60;

export class RedisSeatGate implements SeatGate {
  constructor(
    private readonly redis: Redis,
    private readonly logger: Logger,
  ) {}

  async tryTake(flightId: string, fareClass: FareClass): Promise<GateDecision> {
    try {
      const result = Number(await this.redis.eval(TRY_TAKE, 1, key(flightId, fareClass)));
      if (result === 1) return 'TAKEN';
      if (result === 0) return 'SOLD_OUT';
      return 'UNKNOWN';
    } catch (err) {
      this.logger.warn({ err }, 'Seat gate unavailable, falling back to Postgres');
      return 'UNKNOWN';
    }
  }

  async adjust(flightId: string, fareClass: FareClass, delta: number): Promise<void> {
    try {
      await this.redis.eval(ADJUST, 1, key(flightId, fareClass), String(delta));
    } catch (err) {
      this.logger.warn({ err }, 'Seat gate adjust failed, reconciliation will fix the counter');
    }
  }

  async set(flightId: string, fareClass: FareClass, available: number): Promise<void> {
    try {
      await this.redis.set(key(flightId, fareClass), available, 'EX', COUNTER_TTL_SECONDS);
    } catch (err) {
      this.logger.warn({ err }, 'Seat gate set failed');
    }
  }
}
