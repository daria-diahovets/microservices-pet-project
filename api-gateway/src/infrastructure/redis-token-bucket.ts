import Redis from 'ioredis';
import { Logger } from '@pet/common';

export interface BucketLimit {
  capacity: number;
  refillPerSecond: number;
}

export interface BucketResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

const TOKEN_BUCKET = `
local capacity = tonumber(ARGV[1])
local rate = tonumber(ARGV[2])
local now = tonumber(ARGV[3])
local data = redis.call('HMGET', KEYS[1], 'tokens', 'ts')
local tokens = tonumber(data[1]) or capacity
local ts = tonumber(data[2]) or now
tokens = math.min(capacity, tokens + (now - ts) / 1000 * rate)
local allowed = 0
if tokens >= 1 then
  tokens = tokens - 1
  allowed = 1
end
redis.call('HSET', KEYS[1], 'tokens', tokens, 'ts', now)
redis.call('PEXPIRE', KEYS[1], math.ceil(capacity / rate * 1000) + 1000)
local retry_after = 0
if allowed == 0 then retry_after = math.ceil((1 - tokens) / rate) end
return { allowed, retry_after }`;

export class RedisTokenBucket {
  constructor(
    private readonly redis: Redis,
    private readonly logger: Logger,
  ) {}

  async take(key: string, limit: BucketLimit): Promise<BucketResult> {
    try {
      const [allowed, retryAfter] = (await this.redis.eval(
        TOKEN_BUCKET,
        1,
        `ratelimit:${key}`,
        String(limit.capacity),
        String(limit.refillPerSecond),
        String(Date.now()),
      )) as [number, number];
      return { allowed: allowed === 1, retryAfterSeconds: Math.max(1, retryAfter) };
    } catch (err) {
      this.logger.warn({ err }, 'Rate limiter unavailable, request allowed');
      return { allowed: true, retryAfterSeconds: 0 };
    }
  }
}
